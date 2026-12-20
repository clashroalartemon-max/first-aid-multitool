package ru.firstaid.police;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.app.Activity;
import android.app.Instrumentation;
import android.app.UiAutomation;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Environment;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.view.MotionEvent;
import android.view.ViewGroup;
import android.view.accessibility.AccessibilityNodeInfo;
import android.webkit.WebView;
import androidx.test.ext.junit.rules.ActivityScenarioRule;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.filters.SdkSuppress;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.InputStream;
import java.io.OutputStream;
import org.json.JSONArray;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Rule;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
@SdkSuppress(minSdkVersion = 29) // MediaStore Downloads is used to create an isolated dummy fixture.
public final class MainActivityDocumentReadTest {
    private static final String FILE_CONTENT = "FirstAid-SAF-Read";
    private static final String PAGE_URL = "https://clashroalartemon-max.github.io/assets/www/index.html";
    private static final String LEARNER_URL = "https://clashroalartemon-max.github.io/assets/www/learner.html";
    private static final String ASSIGNMENT = """
        {"kind":"pp-learner-assignment","version":1,"assignmentId":"android-smoke-dummy",
         "title":"Android dummy assignment","briefing":"Test-only course fixture",
         "scenarioIds":["s001","s002"],"mode":"practice","createdAt":1}
        """;
    private static final String PIN_CONTROL = """
        (() => {
          if (location.href !== '%s' || document.readyState !== 'complete') return 'wait';
          const control = document.querySelector('%s');
          if (!control || control.hidden || control.disabled) return 'wait';
          Object.assign(control.style, {position:'fixed', top:'25%%', left:'25%%',
            width:'50%%', height:'25%%', zIndex:'2147483647'});
          return 'ready';
        })()
        """;
    private static final String CHECK_PREVIEW = """
        (() => {
          const preview = document.querySelector('#learner-assignment-preview');
          const status = document.querySelector('#learner-status');
          if (!preview || preview.hidden || !status) return 'awaiting assignment';
          if (status.dataset.state === 'error') return status.textContent;
          return preview.querySelector('strong')?.textContent === 'Android dummy assignment'
            && preview.textContent.includes('Test-only course fixture')
            && preview.querySelectorAll('li').length === 2 ? 'preview verified' : 'unexpected preview';
        })()
        """;
    private static final String INSTALL_TEST_INPUT = """
        (() => {
          if (location.href !== '%s' || document.readyState !== 'complete') return 'wait';
          if (document.getElementById('android-document-test')) return 'ready';
          const input = document.createElement('input');
          input.id = 'android-document-test';
          input.type = 'file';
          input.hidden = true;
          const button = document.createElement('button');
          button.textContent = 'Select fixture';
          button.style.position = 'fixed';
          button.style.top = '25%%';
          button.style.left = '25%%';
          button.style.width = '50%%';
          button.style.height = '25%%';
          button.style.zIndex = '2147483647';
          button.addEventListener('click', () => input.click());
          input.addEventListener('change', async () => {
            try { window.androidDocumentTestResult = await input.files[0].text(); }
            catch (e) { window.androidDocumentTestResult = 'read failed: ' + e; }
          });
          document.body.append(input, button);
          return 'ready';
        })()
        """.formatted(PAGE_URL);

    @Rule
    public final ActivityScenarioRule<MainActivity> activityRule =
        new ActivityScenarioRule<>(MainActivity.class);

    @Test
    public void pickerResultCanBeReadByBundledWebView() throws Exception {
        // A cold emulator can take longer than one JS callback slice to start
        // WebView. Keep the existing overall readiness deadline and exact DOM check.
        assertEquals("Bundled page must prepare the HTML file input within 20 seconds", "\"ready\"",
            pollJs(INSTALL_TEST_INPUT, "\"ready\"", 20_000, true));
        withPickedDocument("txt", "text/plain", FILE_CONTENT, () ->
            assertEquals("The selected document bytes must reach the WebView input", "\"" + FILE_CONTENT + "\"",
                pollJs("window.androidDocumentTestResult || 'waiting'", "\"" + FILE_CONTENT + "\"", 20_000)));
    }

    @Test
    public void learnerImportsPlainAssignmentAndStartsCourse() throws Exception {
        activityRule.getScenario().onActivity(activity -> webView(activity).loadUrl(LEARNER_URL));
        assertEquals("The bundled learner page must offer its actual assignment label", "\"ready\"",
            pollJs(PIN_CONTROL.formatted(LEARNER_URL, "#learner-drop"), "\"ready\"", 20_000, true));
        withPickedDocument("json", "application/json", ASSIGNMENT, () -> {
            assertEquals("The production learner parser must render the preview", "\"preview verified\"",
                pollJs(CHECK_PREVIEW, "\"preview verified\"", 20_000));
            String enterCode = """
                (() => {
                  const input = document.querySelector('#learner-code');
                  input.value = 'ANDROID-SMOKE';
                  input.dispatchEvent(new Event('input', {bubbles:true}));
                  return 'code entered';
                })()
                """;
            assertEquals("\"code entered\"", pollJs(enterCode, "\"code entered\"", 3_000));
            assertEquals("A valid assignment and test code must unlock the real start button", "\"ready\"",
                pollJs(PIN_CONTROL.formatted(LEARNER_URL, "#learner-start"), "\"ready\"", 20_000));
            tapFileInput(InstrumentationRegistry.getInstrumentation());
            String verifyStart = """
                (() => {
                  if (!location.href.endsWith('/scenarios.html?learnerAssignment=1')) return location.href;
                  const saved = JSON.parse(sessionStorage.getItem('pp-learner-assignment-v1') || 'null');
                  return saved?.assignmentId === 'android-smoke-dummy'
                    && sessionStorage.getItem('pp-learner-code-v1') === 'ANDROID-SMOKE'
                    ? 'course opened' : 'assignment missing in destination';
                })()
                """;
            assertEquals("Start must open scenarios and transfer the learner assignment", "\"course opened\"",
                pollJs(verifyStart, "\"course opened\"", 20_000));
        });
    }

    @Test
    public void teacherWorksheetOpensNativePrintWithoutPrintingClassroomUi() throws Exception {
        String url = "https://clashroalartemon-max.github.io/assets/www/teachers.html";
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        AtomicReference<MainActivity> current = new AtomicReference<>();
        activityRule.getScenario().onActivity(activity -> { current.set(activity); webView(activity).loadUrl(url); });
        String prepare = """
            (() => {
              if (location.href !== '%s' || document.readyState !== 'complete') return 'wait';
              if (document.getElementById('android-print-probe')) return 'ready';
              const consent = document.querySelector('#pc-consent');
              if (!consent.checked) consent.click();
              document.querySelector('#pc-date').value = '2026-01-01';
              document.querySelector('#pc-group').value = 'ANDROID-FIXTURE';
              document.querySelector('#pc-title').value = 'Print-only fake worksheet';
              document.querySelector('#pc-session-form').requestSubmit();
              const print = document.querySelector('#pc-print');
              if (print.disabled) return 'print disabled';
              const trigger = document.createElement('button');
              trigger.id = 'android-print-probe';
              trigger.textContent = 'Invoke actual worksheet print button';
              Object.assign(trigger.style, {position:'fixed', top:'25%%', left:'25%%',
                width:'50%%', height:'25%%', zIndex:'2147483647'});
              trigger.addEventListener('click', () => {
                print.click();
                window.androidPrintProbe = String(document.querySelector('#pc-print-area').textContent
                    .includes('Print-only fake worksheet'));
              });
              document.body.append(trigger);
              return 'ready';
            })()
            """.formatted(url);
        assertEquals("\"ready\"", pollJs(prepare, "\"ready\"", 20_000));
        assertNativePrintDocument(current.get(), """
            document.querySelector('h1')?.textContent === 'Лист оценивания практических навыков'
            && document.body.textContent.includes('Print-only fake worksheet')
            && document.querySelectorAll('table').length === 1
            && !document.querySelector('button, input, nav, script') ? 'worksheet only' : 'wrong output'
            """, "\"worksheet only\"");
    }

    @Test
    public void teacherLessonPlanPrintsOnlyItsTitleAndStages() throws Exception {
        String url = "https://clashroalartemon-max.github.io/assets/www/teachers.html";
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        AtomicReference<MainActivity> current = new AtomicReference<>();
        activityRule.getScenario().onActivity(activity -> { current.set(activity); webView(activity).loadUrl(url); });
        assertEquals("\"ready\"", pollJs("""
            (() => {
              if (location.href !== '%s' || document.readyState !== 'complete'
                  || !document.querySelector('#tl-topic option[value="bleed"]')
                  || !document.querySelector('#tl-test option[value="test-04-krovotecheniya.json"]')) return 'wait';
              const jump = document.getElementById('pc-jump');
              jump.value = 'tp-lesson-builder';
              jump.dispatchEvent(new Event('change', {bubbles:true}));
              if (document.getElementById('tp-lesson-builder').classList.contains('tool-folded')) return 'wait';
              document.getElementById('tl-duration').value = '45';
              document.getElementById('tl-title').value = 'Android <b>45-minute plan</b>';
              document.getElementById('tl-group').value = 'ANDROID-PRIVATE-GROUP';
              document.querySelector('#pp-classroom .pc-intro').append(' ANDROID-PRIVATE-JOURNAL');
              return 'ready';
            })()
            """.formatted(url), "\"ready\"", 20_000, true));
        assertEquals("\"ready\"", pollJs(PIN_CONTROL.formatted(url, "#tl-generate"), "\"ready\"", 10_000, true));
        tapFileInput(instrumentation);
        assertEquals("\"ready\"", pollJs("""
            (() => {
              if (document.querySelectorAll('#tl-plan article[data-stage]').length !== 6
                  || !document.getElementById('tl-total')?.textContent.startsWith('45 / 45')) return 'wait';
              const field = document.querySelector('#tl-plan textarea[data-field="description"]');
              field.value = 'Synthetic stage <b>description</b>';
              field.dispatchEvent(new Event('input',{bubbles:true}));
              document.getElementById('tl-generate').removeAttribute('style');
              return 'ready';
            })()
            """, "\"ready\"", 10_000, true));
        assertEquals("\"ready\"", pollJs(PIN_CONTROL.formatted(url, "#tl-print"), "\"ready\"", 10_000, true));
        assertNativePrintDocument(current.get(), """
            (() => {
              const rows = [...document.querySelectorAll('tbody tr')];
              return document.querySelector('h1')?.textContent === 'Android <b>45-minute plan</b>'
                && document.querySelector('p')?.textContent === 'Продолжительность: 45 мин.'
                && rows.length === 6 && rows.every(row => row.cells.length === 3)
                && rows.map(row => row.cells[1].textContent).join(',') === '3,7,8,17,7,3'
                && rows[0].cells[2].textContent === 'Synthetic stage <b>description</b>'
                && !document.body.textContent.includes('ANDROID-PRIVATE-')
                && !document.querySelector('b, a, button, input, textarea, nav, script, #pp-classroom')
                ? 'plan only' : 'wrong output';
            })()
            """, "\"plan only\"");
    }

    @Test
    public void reloadingSameTeacherPageRejectsDelayedLessonPrintSnapshot() throws Exception {
        String url = "https://clashroalartemon-max.github.io/assets/www/teachers.html";
        activityRule.getScenario().onActivity(activity -> webView(activity).loadUrl(url));
        assertEquals("\"ready\"", pollJs("""
            (() => {
              if (location.href !== '%s' || document.readyState !== 'complete'
                  || !document.getElementById('tl-print')) return 'wait';
              window.androidPrintPageBeforeReload = true;
              return 'ready';
            })()
            """.formatted(url), "\"ready\"", 20_000, true));

        java.lang.reflect.Method capture = MainActivity.class.getDeclaredMethod("captureTeacherPrintRequest");
        capture.setAccessible(true);
        AtomicReference<Object> oldRequest = new AtomicReference<>();
        activityRule.getScenario().onActivity(activity -> {
            try {
                oldRequest.set(capture.invoke(activity));
                assertNotNull("The original teacher page must be eligible to request print", oldRequest.get());
                webView(activity).reload();
            } catch (ReflectiveOperationException error) { throw new AssertionError(error); }
        });
        assertEquals("\"ready\"", pollJs("""
            (() => location.href === '%s' && document.readyState === 'complete'
              && !window.androidPrintPageBeforeReload && document.getElementById('tl-print')
              ? 'ready' : 'wait')()
            """.formatted(url), "\"ready\"", 20_000, true));

        java.lang.reflect.Method complete = MainActivity.class.getDeclaredMethod(
            "completeTeacherPrintSnapshot", oldRequest.get().getClass(), boolean.class, String.class);
        java.lang.reflect.Field printView = MainActivity.class.getDeclaredField("worksheetView");
        complete.setAccessible(true);
        printView.setAccessible(true);
        // Deliver a valid synthetic snapshot late at the real callback seam, not through a WebView bridge.
        String snapshot = """
            {"title":"Synthetic delayed plan","duration":45,"rows":[["Synthetic stage",45,"Test-only content"]]}
            """;
        activityRule.getScenario().onActivity(activity -> {
            try {
                assertNotNull("The reloaded page has the same eligible URL", capture.invoke(activity));
                complete.invoke(activity, oldRequest.get(), true, snapshot);
                assertTrue("A delayed snapshot from the original page must not create even an inert print view",
                    printView.get(activity) == null);
            } catch (ReflectiveOperationException error) { throw new AssertionError(error); }
        });
    }

    private void assertNativePrintDocument(MainActivity activity, String predicate, String expected) throws Exception {
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        UiAutomation ui = instrumentation.getUiAutomation();
        tapFileInput(instrumentation);
        boolean spooler = false;
        long deadline = SystemClock.elapsedRealtime() + 20_000;
        do {
            AccessibilityNodeInfo visible = ui.getRootInActiveWindow();
            if (visible != null && "com.android.printspooler".contentEquals(visible.getPackageName())) {
                spooler = true;
                break;
            }
            SystemClock.sleep(120);
        } while (SystemClock.elapsedRealtime() < deadline);
        java.lang.reflect.Field field = MainActivity.class.getDeclaredField("worksheetView");
        field.setAccessible(true);
        AtomicReference<WebView> printed = new AtomicReference<>();
        Throwable primary = null;
        try {
            assertTrue("The system print preview must open", spooler);
            AtomicReference<String> content = new AtomicReference<>();
            CountDownLatch returned = new CountDownLatch(1);
            instrumentation.runOnMainSync(() -> {
                try {
                    WebView output = (WebView) field.get(activity);
                    assertNotNull("A separate inert print WebView must be used", output);
                    printed.set(output);
                    assertTrue("The live teacher view must not be sent to PrintManager",
                        output != webView(activity));
                    assertTrue("The print view must not load network content", output.getSettings().getBlockNetworkLoads());
                    assertTrue("The print view must have scripting disabled", !output.getSettings().getJavaScriptEnabled());
                    // Chromium only permits evaluateJavascript while JavaScript is enabled. Enable it
                    // in the test after recording the production settings to inspect the inert DOM.
                    output.getSettings().setJavaScriptEnabled(true);
                    output.evaluateJavascript(predicate, value -> {
                            output.getSettings().setJavaScriptEnabled(false);
                            content.set(value);
                            returned.countDown();
                        });
                } catch (IllegalAccessException error) { throw new AssertionError(error); }
            });
            assertTrue("Inspection of the print document finished", returned.await(5, TimeUnit.SECONDS));
            assertEquals(expected, content.get());
        } catch (Exception | AssertionError failure) {
            primary = failure;
            throw failure;
        } finally {
            if (spooler) {
                try {
                    assertTrue("Android must accept Back from the system print preview",
                        ui.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK));
                    if (printed.get() != null) awaitPrintTeardown(ui, activity, field, printed.get());
                } catch (Exception | AssertionError teardown) {
                    if (primary == null) throw teardown;
                    primary.addSuppressed(teardown);
                }
            }
        }
    }

    private void awaitPrintTeardown(UiAutomation ui, MainActivity activity,
            java.lang.reflect.Field field, WebView printed) throws Exception {
        android.os.Handler main = new android.os.Handler(activity.getMainLooper());
        long deadline = SystemClock.elapsedRealtime() + 10_000;
        boolean appForeground = false;
        boolean outputReleased = false;
        do {
            AccessibilityNodeInfo visible = ui.getRootInActiveWindow();
            CharSequence visiblePackage = visible == null ? null : visible.getPackageName();
            appForeground = visiblePackage != null && activity.getPackageName().contentEquals(visiblePackage);
            long remaining = deadline - SystemClock.elapsedRealtime();
            if (remaining <= 0) break;
            java.util.concurrent.FutureTask<Object> readOutput = new java.util.concurrent.FutureTask<>(() -> {
                assertFalse("The original teacher Activity must not be finishing during print teardown",
                    activity.isFinishing());
                assertFalse("The original teacher Activity must not be destroyed during print teardown",
                    activity.isDestroyed());
                return field.get(activity);
            });
            assertTrue("Print teardown ownership check must reach the main thread", main.post(readOutput));
            Object activeOutput;
            try {
                activeOutput = readOutput.get(remaining, TimeUnit.MILLISECONDS);
            } catch (java.util.concurrent.ExecutionException observationFailure) {
                if (observationFailure.getCause() instanceof AssertionError) {
                    throw (AssertionError) observationFailure.getCause();
                }
                throw observationFailure;
            } catch (java.util.concurrent.TimeoutException timeout) {
                readOutput.cancel(false);
                throw new AssertionError("Main thread did not report print teardown before the deadline", timeout);
            }
            assertTrue("The exact print output must not be replaced during teardown",
                activeOutput == null || activeOutput == printed);
            outputReleased = activeOutput == null;
            if (appForeground && outputReleased) return;
            long next = Math.min(120, deadline - SystemClock.elapsedRealtime());
            if (next > 0) SystemClock.sleep(next);
        } while (SystemClock.elapsedRealtime() < deadline);
        throw new AssertionError("Print teardown incomplete after Back: app foreground=" + appForeground
            + ", original print output released=" + outputReleased);
    }

    @Test
    public void journalBackupPreservesActualBlobBytesAndCancelDoesNotWrite() throws Exception {
        String url = "https://clashroalartemon-max.github.io/assets/www/teachers.html";
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        activityRule.getScenario().onActivity(activity -> webView(activity).loadUrl(url));
        String prepare = """
            (() => {
              if (location.href !== '%s' || document.readyState !== 'complete') return 'wait';
              if (window.androidJournalTestPrepared) return 'ready';
              const originalSet = Storage.prototype.setItem;
              Storage.prototype.setItem = function(key, value) {
                if (key === 'pp-classroom-v1' || key === 'pp-classroom-consent') throw new Error('test volatile mode');
                return originalSet.call(this, key, value);
              };
              const consent = document.querySelector('#pc-consent');
              if (!consent.checked) consent.click();
              for (let i = 0; i < 80; i++) {
                document.querySelector('#pc-date').value = '2026-01-01';
                document.querySelector('#pc-group').value = 'ANDROID-FIXTURE';
                document.querySelector('#pc-title').value = 'Тест без личных данных 測試 ' + 'синтетическое содержимое '.repeat(2) + i;
                document.querySelector('#pc-session-form').requestSubmit();
              }
              const button = document.querySelector('#pc-export-json');
              if (button.disabled) return 'export disabled';
              Object.assign(button.style, {position:'fixed', top:'25%%', left:'25%%',
                width:'50%%', height:'25%%', zIndex:'2147483647'});
              const originalBlob = URL.createObjectURL;
              URL.createObjectURL = function(blob) {
                if (blob.type === 'application/json;charset=utf-8') {
                  blob.text().then(text => { window.androidJournalExpected = text; });
                }
                return originalBlob.call(this, blob);
              };
              window.androidJournalTestPrepared = true;
              return 'ready';
            })()
            """.formatted(url);
        assertEquals("Journal page must become ready before tapping export",
            "\"ready\"", pollJs(prepare, "\"ready\"", 20_000, true));

        Context context = instrumentation.getTargetContext();
        ContentResolver resolver = context.getContentResolver();
        ContentValues info = new ContentValues();
        info.put(MediaStore.Downloads.DISPLAY_NAME, "firstaid-dummy-save-" + UUID.randomUUID() + ".json");
        info.put(MediaStore.Downloads.MIME_TYPE, "application/json");
        info.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        Uri fixture = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, info);
        assertNotNull("Could not create an isolated dummy save destination", fixture);
        // The test reads the fixture after cancellation; its grant is separate from the app's returned write grant.
        context.grantUriPermission(context.getPackageName(), fixture,
            Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        try {
            // Inserting a MediaStore row can leave the physical test file unmaterialized.
            try (OutputStream baseline = resolver.openOutputStream(fixture, "wt")) {
                assertNotNull("Could not materialize the zero-byte dummy destination", baseline);
            }
            assertArrayEquals("The dummy destination must start as a readable empty file",
                new byte[0], readFixture(resolver, fixture));
            assertEquals("Fixture must have an explicit temporary write grant", PackageManager.PERMISSION_GRANTED,
                context.checkUriPermission(fixture, android.os.Process.myPid(), android.os.Process.myUid(),
                    Intent.FLAG_GRANT_WRITE_URI_PERMISSION));
            AtomicReference<Intent> observed = new AtomicReference<>();
            AtomicBoolean canceled = new AtomicBoolean(true);
            Instrumentation.ActivityMonitor monitor = new Instrumentation.ActivityMonitor() {
                @Override public Instrumentation.ActivityResult onStartActivity(Intent intent) {
                    if (!Intent.ACTION_CREATE_DOCUMENT.equals(intent.getAction())) return null;
                    observed.set(new Intent(intent));
                    if (canceled.get()) return new Instrumentation.ActivityResult(Activity.RESULT_CANCELED, null);
                    Intent selected = new Intent().setData(fixture)
                        .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    return new Instrumentation.ActivityResult(Activity.RESULT_OK, selected);
                }
            };
            instrumentation.addMonitor(monitor);
            try {
                tapFileInput(instrumentation);
                assertJournalPicker(awaitPicker(observed));
                instrumentation.waitForIdleSync();
                assertArrayEquals("Cancel must not write any bytes to the dummy destination",
                    new byte[0], readFixture(resolver, fixture));

                canceled.set(false);
                observed.set(null);
                tapFileInput(instrumentation);
                assertJournalPicker(awaitPicker(observed));
                String expectedRaw = pollJs("""
                    (() => {
                      const actual = window.androidJournalExpected;
                      return actual && actual.length > 16384 && actual.includes('測試') ? 'ready' : 'waiting';
                    })()
                    """, "\"ready\"", 5_000);
                assertEquals("The real exporter must emit multi-chunk non-ASCII volatile state", "\"ready\"", expectedRaw);
                CountDownLatch returned = new CountDownLatch(1);
                AtomicReference<String> encoded = new AtomicReference<>();
                activityRule.getScenario().onActivity(activity ->
                    webView(activity).evaluateJavascript("window.androidJournalExpected", value -> {
                        encoded.set(value);
                        returned.countDown();
                    }));
                assertTrue(returned.await(5, TimeUnit.SECONDS));
                String expectedJson = new JSONArray("[" + encoded.get() + "]").getString(0);
                assertEquals("All 80 legitimate sessions are in the captured backup",
                    80, new org.json.JSONObject(expectedJson).getJSONArray("sessions").length());
                byte[] expected = expectedJson.getBytes(StandardCharsets.UTF_8);
                byte[] actual;
                long deadline = SystemClock.elapsedRealtime() + 8_000;
                do {
                    actual = readFixture(resolver, fixture);
                    if (actual.length >= expected.length) break;
                    SystemClock.sleep(120);
                } while (SystemClock.elapsedRealtime() < deadline);
                assertArrayEquals("The native write must preserve the real Blob byte for byte", expected, actual);
            } finally {
                instrumentation.removeMonitor(monitor);
            }
        } finally {
            context.revokeUriPermission(fixture,
                Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            resolver.delete(fixture, null, null);
        }
    }

    @Test
    public void teacherAssignmentSavesExactOriginalJson() throws Exception {
        String url = PAGE_URL.replace("index.html", "teachers.html");
        activityRule.getScenario().onActivity(activity -> webView(activity).loadUrl(url));
        String prepare = """
            (() => {
              if (location.href !== '%s' || document.readyState !== 'complete') return 'wait';
              const el = selector => document.querySelector(selector);
              const change = (control, value) => {
                control.value = value;
                control.dispatchEvent(new Event('input', {bubbles:true}));
                control.dispatchEvent(new Event('change', {bubbles:true}));
              };
              let step = window.androidAssignmentFixtureStep || 0;
              if (step === 0) {
                const consent = el('#pc-consent'), session = el('#pc-session-form button');
                if (!consent || !session) return 'wait';
                if (!consent.checked) consent.click();
                if (session.disabled) return 'wait';
                change(el('#pc-group'), 'DEMO');
                change(el('#pc-title'), 'DEMO Android assignment');
                session.click();
                window.androidAssignmentFixtureStep = step = 1;
              }
              if (step === 1) {
                const codes = el('#pc-student-codes-bulk'), addStudents = el('#pc-student-bulk-add');
                if (!codes || !addStudents) return 'wait';
                if (!window.androidAssignmentRosterAdded) {
                  change(codes, 'DEMO-01,DEMO-02');
                  addStudents.click();
                  window.androidAssignmentRosterAdded = true;
                }
                const create = el('#pc-live-create');
                if (!create || create.disabled) return 'wait';
                create.click();
                window.androidAssignmentFixtureStep = step = 2;
              }
              if (step === 2 || step === 3) {
                let add = el('#pcl-add-case');
                const id = step === 2 ? 's001' : 's002';
                if (!add || add.disabled || ![...add.options].some(o => o.value === id)) return 'wait';
                if (step === 2) { change(el('#pcl-mode'), 'exam'); add = el('#pcl-add-case'); }
                add.value = id;
                add.dispatchEvent(new Event('change', {bubbles:true}));
                window.androidAssignmentFixtureStep = step + 1;
                return 'wait';
              }
              const brief = el('#pcl-brief');
              if (!brief) return 'wait';
              if (step === 4) {
                change(brief, 'DEMO two-scenario briefing');
                window.androidAssignmentFixtureStep = 5;
                const createUrl = URL.createObjectURL;
                URL.createObjectURL = function(blob) {
                  if (blob.type === 'application/json;charset=utf-8') {
                    blob.text().then(text => { window.androidAssignmentExpected = text; });
                  }
                  return createUrl.call(this, blob);
                };
              }
              const issue = el('#pc-live-run button[data-report="assignment"]');
              if (!issue || issue.disabled) return 'wait';
              Object.assign(issue.style, {position:'fixed', top:'25%%', left:'25%%',
                width:'50%%', height:'25%%', zIndex:'2147483647'});
              return 'ready';
            })()
            """.formatted(url);
        assertEquals("\"ready\"", pollJs(prepare, "\"ready\"", 25_000, true));
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        Context context = instrumentation.getTargetContext();
        ContentResolver resolver = context.getContentResolver();
        ContentValues info = new ContentValues();
        info.put(MediaStore.Downloads.DISPLAY_NAME, "firstaid-dummy-assignment-" + UUID.randomUUID() + ".json");
        info.put(MediaStore.Downloads.MIME_TYPE, "application/json");
        info.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        Uri fixture = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, info);
        assertNotNull(fixture);
        // The test reads the fixture after cancellation; its grant is separate from the app's returned write grant.
        context.grantUriPermission(context.getPackageName(), fixture,
            Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        try {
            try (OutputStream baseline = resolver.openOutputStream(fixture, "wt")) { assertNotNull(baseline); }
            assertArrayEquals(new byte[0], readFixture(resolver, fixture));
            AtomicReference<Intent> observed = new AtomicReference<>();
            Instrumentation.ActivityMonitor monitor = new Instrumentation.ActivityMonitor() {
                @Override public Instrumentation.ActivityResult onStartActivity(Intent intent) {
                    if (!Intent.ACTION_CREATE_DOCUMENT.equals(intent.getAction())) return null;
                    observed.set(new Intent(intent));
                    return new Instrumentation.ActivityResult(Activity.RESULT_OK,
                        new Intent().setData(fixture).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION));
                }
            };
            instrumentation.addMonitor(monitor);
            try {
                tapFileInput(instrumentation);
                Intent picker = awaitPicker(observed);
                assertTrue(picker.hasCategory(Intent.CATEGORY_OPENABLE));
                assertEquals("application/json", picker.getType());
                assertEquals("zadanie-kursantu.json", picker.getStringExtra(Intent.EXTRA_TITLE));
                assertEquals(0, picker.getFlags() & Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                assertEquals("\"ready\"", pollJs("window.androidAssignmentExpected ? 'ready' : 'wait'",
                    "\"ready\"", 6_000, true));
                CountDownLatch returned = new CountDownLatch(1);
                AtomicReference<String> encoded = new AtomicReference<>();
                activityRule.getScenario().onActivity(activity ->
                    webView(activity).evaluateJavascript("window.androidAssignmentExpected", value -> {
                        encoded.set(value);
                        returned.countDown();
                    }));
                assertTrue(returned.await(5, TimeUnit.SECONDS));
                String json = new JSONArray("[" + encoded.get() + "]").getString(0);
                org.json.JSONObject assignment = new org.json.JSONObject(json);
                assertEquals("pp-learner-assignment", assignment.getString("kind"));
                assertEquals("exam", assignment.getString("mode"));
                assertEquals("[\"s001\",\"s002\"]", assignment.getJSONArray("scenarioIds").toString());
                byte[] expected = json.getBytes(StandardCharsets.UTF_8);
                byte[] actual;
                long deadline = SystemClock.elapsedRealtime() + 8_000;
                do {
                    actual = readFixture(resolver, fixture);
                    if (actual.length >= expected.length) break;
                    SystemClock.sleep(120);
                } while (SystemClock.elapsedRealtime() < deadline);
                assertArrayEquals("Native assignment save must preserve the real bytes", expected, actual);
            } finally { instrumentation.removeMonitor(monitor); }
        } finally {
            context.revokeUriPermission(fixture,
                Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            resolver.delete(fixture, null, null);
        }
    }

    @Test
    public void learnerMissionReportSavesExactOriginalJson() throws Exception {
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        activityRule.getScenario().onActivity(activity -> webView(activity).loadUrl(LEARNER_URL));
        assertEquals("\"ready\"", pollJs(PIN_CONTROL.formatted(LEARNER_URL, "#learner-drop"),
            "\"ready\"", 20_000, true));
        withPickedDocument("json", "application/json", ASSIGNMENT, () -> {
            assertEquals("\"preview verified\"", pollJs(CHECK_PREVIEW, "\"preview verified\"", 20_000, true));
            assertEquals("\"code entered\"", pollJs("""
                (() => {
                  const input = document.querySelector('#learner-code');
                  input.value = 'ANDROID-SMOKE';
                  input.dispatchEvent(new Event('input', {bubbles:true}));
                  return 'code entered';
                })()
                """, "\"code entered\"", 5_000));
            assertEquals("\"ready\"", pollJs(PIN_CONTROL.formatted(LEARNER_URL, "#learner-start"),
                "\"ready\"", 20_000, true));
            tapFileInput(instrumentation);
        });
        String finishMission = """
            (() => {
              if (!location.href.endsWith('/scenarios.html?learnerAssignment=1') ||
                  document.readyState !== 'complete') return 'wait';
              const report = document.querySelector('.mission-summary button[data-mission-export="1"]');
              if (!report) {
                const action = document.querySelector('#scn-mission-next') ||
                  document.querySelector('#scn-choices [data-choice]');
                if (action && !action.disabled && action.getClientRects().length) action.click();
                return 'wait';
              }
              if (document.querySelectorAll('.mission-results > li').length !== 2) return 'wrong count';
              if (!window.androidMissionCaptureReady) {
                const original = URL.createObjectURL;
                URL.createObjectURL = function(blob) {
                  if (blob.type === 'application/json;charset=utf-8') {
                    blob.text().then(text => { window.androidMissionExpected = text; });
                  }
                  return original.call(this, blob);
                };
                window.androidMissionCaptureReady = true;
              }
              Object.assign(report.style, {position:'fixed', top:'25%', left:'25%',
                width:'50%', height:'25%', zIndex:'2147483647'});
              return report.disabled ? 'wait' : 'ready';
            })()
            """;
        assertEquals("Real two-scenario mission must reach the combined report button",
            "\"ready\"", pollJs(finishMission, "\"ready\"", 30_000, true));

        Context context = instrumentation.getTargetContext();
        ContentResolver resolver = context.getContentResolver();
        ContentValues info = new ContentValues();
        info.put(MediaStore.Downloads.DISPLAY_NAME, "firstaid-dummy-save-" + UUID.randomUUID() + ".json");
        info.put(MediaStore.Downloads.MIME_TYPE, "application/json");
        info.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        Uri fixture = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, info);
        assertNotNull("Could not create an isolated dummy save destination", fixture);
        // The test reads the fixture after cancellation; its grant is separate from the app's returned write grant.
        context.grantUriPermission(context.getPackageName(), fixture,
            Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        try {
            // Inserting a MediaStore row can leave the physical test file unmaterialized.
            try (OutputStream baseline = resolver.openOutputStream(fixture, "wt")) {
                assertNotNull("Could not materialize the zero-byte dummy destination", baseline);
            }
            assertArrayEquals("The dummy destination must start as a readable empty file",
                new byte[0], readFixture(resolver, fixture));
            assertEquals("Fixture must have an explicit temporary write grant", PackageManager.PERMISSION_GRANTED,
                context.checkUriPermission(fixture, android.os.Process.myPid(), android.os.Process.myUid(),
                    Intent.FLAG_GRANT_WRITE_URI_PERMISSION));
            AtomicReference<Intent> observed = new AtomicReference<>();
            AtomicBoolean canceled = new AtomicBoolean(true);
            Instrumentation.ActivityMonitor monitor = new Instrumentation.ActivityMonitor() {
                @Override public Instrumentation.ActivityResult onStartActivity(Intent intent) {
                    if (!Intent.ACTION_CREATE_DOCUMENT.equals(intent.getAction())) return null;
                    observed.set(new Intent(intent));
                    if (canceled.get()) return new Instrumentation.ActivityResult(Activity.RESULT_CANCELED, null);
                    Intent selected = new Intent().setData(fixture)
                        .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    return new Instrumentation.ActivityResult(Activity.RESULT_OK, selected);
                }
            };
            instrumentation.addMonitor(monitor);
            try {
                tapFileInput(instrumentation);
                Intent picker = awaitPicker(observed);
                assertTrue(picker.hasCategory(Intent.CATEGORY_OPENABLE));
                assertEquals("application/json", picker.getType());
                assertEquals("otchet-missii.json", picker.getStringExtra(Intent.EXTRA_TITLE));
                assertEquals(0, picker.getFlags() & Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                instrumentation.waitForIdleSync();
                assertArrayEquals("Cancel must not write any bytes to the dummy destination",
                    new byte[0], readFixture(resolver, fixture));

                canceled.set(false);
                observed.set(null);
                tapFileInput(instrumentation);
                assertEquals("otchet-missii.json", awaitPicker(observed).getStringExtra(Intent.EXTRA_TITLE));
                String expectedRaw = pollJs("""
                    (() => {
                      const actual = window.androidMissionExpected;
                      return actual && actual.includes('pp-scenario-mission-result') ? 'ready' : 'waiting';
                    })()
                    """, "\"ready\"", 5_000);
                assertEquals("The real exporter must emit the combined mission report", "\"ready\"", expectedRaw);
                CountDownLatch returned = new CountDownLatch(1);
                AtomicReference<String> encoded = new AtomicReference<>();
                activityRule.getScenario().onActivity(activity ->
                    webView(activity).evaluateJavascript("window.androidMissionExpected", value -> {
                        encoded.set(value);
                        returned.countDown();
                    }));
                assertTrue(returned.await(5, TimeUnit.SECONDS));
                String expectedJson = new JSONArray("[" + encoded.get() + "]").getString(0);
                org.json.JSONObject report = new org.json.JSONObject(expectedJson);
                assertEquals("pp-scenario-mission-result", report.getString("kind"));
                assertEquals(1, report.getInt("version"));
                assertEquals("android-smoke-dummy", report.getString("assignmentId"));
                assertEquals("ANDROID-SMOKE", report.getString("studentCode"));
                JSONArray results = report.getJSONArray("results");
                assertEquals(2, results.length());
                assertEquals("s001", results.getJSONObject(0).getString("scenarioId"));
                assertEquals("s002", results.getJSONObject(1).getString("scenarioId"));
                byte[] expected = expectedJson.getBytes(StandardCharsets.UTF_8);
                byte[] actual;
                long deadline = SystemClock.elapsedRealtime() + 8_000;
                do {
                    actual = readFixture(resolver, fixture);
                    if (actual.length >= expected.length) break;
                    SystemClock.sleep(120);
                } while (SystemClock.elapsedRealtime() < deadline);
                assertArrayEquals("The native write must preserve the real Blob byte for byte", expected, actual);
            } finally {
                instrumentation.removeMonitor(monitor);
            }
        } finally {
            context.revokeUriPermission(fixture,
                Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            resolver.delete(fixture, null, null);
        }
    }


    @Test
    public void learnerCustomAssessmentReportSavesExactOriginalJson() throws Exception {
        String assignment = """
            {"kind":"pp-custom-assessment","version":1,"id":"android-assessment-demo",
             "title":"DEMO Android assessment","minutes":5,"questions":[
               {"id":"q1","text":"DEMO first marker","options":[{"id":"a","text":"Alpha"},{"id":"b","text":"Bravo"}]},
               {"id":"q2","text":"DEMO second marker","options":[{"id":"a","text":"Circle"},{"id":"b","text":"Square"}]}
             ]}
            """;
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        activityRule.getScenario().onActivity(activity -> webView(activity).loadUrl(LEARNER_URL));
        assertEquals("Custom assessment file input must be available", "\"ready\"",
            pollJs(PIN_CONTROL.formatted(LEARNER_URL, "#cal-file"), "\"ready\"", 20_000, true));
        withPickedDocument("json", "application/json", assignment, () -> {
            assertEquals("The real parser must render the assignment preview", "\"preview\"",
                pollJs("""
                    (() => {
                      const preview = document.querySelector('#cal-preview');
                      const start = document.querySelector('#cal-start');
                      return preview?.textContent.includes('DEMO Android assessment') &&
                        start && !start.disabled ? 'preview' : 'wait';
                    })()
                    """, "\"preview\"", 20_000, true));
        });
        String finishAssessment = """
            (() => {
              const get = selector => document.querySelector(selector);
              const visible = el => el && !el.disabled && el.getClientRects().length;
              const start = get('#cal-start'), code = get('#cal-code');
              if (!window.androidCalStarted && visible(start)) {
                window.androidCalStarted = true;
                code.value = 'ANDROID-DEMO';
                code.dispatchEvent(new Event('input', {bubbles:true}));
                start.click();
                return 'wait';
              }
              const question = get('#cal-question')?.textContent || '';
              const findRadio = text => [...document.querySelectorAll('#cal-choices label')]
                .find(label => label.textContent.trim() === text)?.querySelector('input');
              if (!window.androidCalQ1 && question.includes('DEMO first marker')) {
                const radio = findRadio('Alpha'), next = get('#cal-next');
                if (!visible(radio) || !visible(next)) return 'wait';
                radio.click();
                window.androidCalQ1 = true;
                next.click();
                return 'wait';
              }
              if (window.androidCalQ1 && !window.androidCalQ2 && question.includes('DEMO second marker')) {
                const radio = findRadio('Square'), finish = get('#cal-finish');
                if (!visible(radio) || !visible(finish)) return 'wait';
                radio.click();
                window.androidCalQ2 = true;
                const confirm = window.confirm;
                try {
                  window.confirm = () => { window.androidCalConfirm = true; return true; };
                  finish.click();
                } finally {
                  window.confirm = confirm;
                }
              }
              const report = get('#cal-download');
              if (!window.androidCalConfirm || !visible(report)) return 'wait';
              if (!window.androidCalCapture) {
                window.androidCalCapture = true;
                const original = URL.createObjectURL;
                URL.createObjectURL = function(blob) {
                  if (blob.type === 'application/json;charset=utf-8') {
                    blob.text().then(text => { window.androidCalExpected = text; });
                  }
                  return original.call(this, blob);
                };
                Object.assign(report.style, {position:'fixed', top:'25%', left:'25%',
                  width:'50%', height:'25%', zIndex:'2147483647'});
              }
              return 'ready';
            })()
            """;
        assertEquals("Both questions must be completed via the assessment form", "\"ready\"",
            pollJs(finishAssessment, "\"ready\"", 20_000, true));

        Context context = instrumentation.getTargetContext();
        ContentResolver resolver = context.getContentResolver();
        ContentValues info = new ContentValues();
        info.put(MediaStore.Downloads.DISPLAY_NAME, "firstaid-assessment-demo-" + UUID.randomUUID() + ".json");
        info.put(MediaStore.Downloads.MIME_TYPE, "application/json");
        info.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        Uri fixture = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, info);
        assertNotNull(fixture);
        try {
            context.grantUriPermission(context.getPackageName(), fixture, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            try (OutputStream out = resolver.openOutputStream(fixture, "wt")) {
                assertNotNull(out);
            }
            assertArrayEquals(new byte[0], readFixture(resolver, fixture));
            assertEquals(PackageManager.PERMISSION_GRANTED,
                context.checkUriPermission(fixture, android.os.Process.myPid(), android.os.Process.myUid(),
                    Intent.FLAG_GRANT_WRITE_URI_PERMISSION));
            AtomicReference<Intent> observed = new AtomicReference<>();
            Instrumentation.ActivityMonitor monitor = new Instrumentation.ActivityMonitor() {
                @Override public Instrumentation.ActivityResult onStartActivity(Intent intent) {
                    if (!Intent.ACTION_CREATE_DOCUMENT.equals(intent.getAction())) return null;
                    observed.set(new Intent(intent));
                    return new Instrumentation.ActivityResult(Activity.RESULT_OK,
                        new Intent().setData(fixture).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION));
                }
            };
            instrumentation.addMonitor(monitor);
            try {
                tapFileInput(instrumentation);
                Intent picker = awaitPicker(observed);
                assertTrue(picker.hasCategory(Intent.CATEGORY_OPENABLE));
                assertEquals("application/json", picker.getType());
                assertEquals("assessment-report.json", picker.getStringExtra(Intent.EXTRA_TITLE));
                assertEquals(0, picker.getFlags() & Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                assertEquals("\"ready\"", pollJs("window.androidCalExpected ? 'ready' : 'wait'",
                    "\"ready\"", 5_000, true));
                CountDownLatch returned = new CountDownLatch(1);
                AtomicReference<String> encoded = new AtomicReference<>();
                activityRule.getScenario().onActivity(activity ->
                    webView(activity).evaluateJavascript("window.androidCalExpected", value -> {
                        encoded.set(value);
                        returned.countDown();
                    }));
                assertTrue(returned.await(5, TimeUnit.SECONDS));
                String expectedJson = new JSONArray("[" + encoded.get() + "]").getString(0);
                org.json.JSONObject report = new org.json.JSONObject(expectedJson);
                assertEquals("pp-custom-assessment-report", report.getString("kind"));
                assertEquals(1, report.getInt("version"));
                assertEquals("android-assessment-demo", report.getString("assignmentId"));
                assertEquals("ANDROID-DEMO", report.getString("code"));
                assertEquals("completed", report.getString("status"));
                org.json.JSONObject answers = report.getJSONObject("answers");
                assertEquals(2, answers.length());
                assertEquals("a", answers.getString("q1"));
                assertEquals("b", answers.getString("q2"));
                byte[] expected = expectedJson.getBytes(StandardCharsets.UTF_8);
                byte[] actual;
                long deadline = SystemClock.elapsedRealtime() + 8_000;
                do {
                    actual = readFixture(resolver, fixture);
                    if (actual.length >= expected.length) break;
                    SystemClock.sleep(120);
                } while (SystemClock.elapsedRealtime() < deadline);
                assertArrayEquals("Native assessment save must preserve the original Blob bytes", expected, actual);
            } finally {
                instrumentation.removeMonitor(monitor);
            }
        } finally {
            context.revokeUriPermission(fixture, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            resolver.delete(fixture, null, null);
        }
    }

    @Test
    public void teacherCustomAssessmentFilesSaveExactOriginalJson() throws Exception {
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        String teacherUrl = "https://clashroalartemon-max.github.io/assets/www/teachers.html";
        activityRule.getScenario().onActivity(activity -> webView(activity).loadUrl(teacherUrl));
        assertEquals("\"ready\"", pollJs("""
            (() => {
              if (!location.href.endsWith('/teachers.html') || document.readyState !== 'complete') return 'wait';
              const el = id => document.getElementById(id);
              if (!window.androidAuthorCreated) {
                if (!el('qb-author-form') || !el('ca-teacher-form') || !window.PP_CUSTOM_ASSESSMENT) return 'wait';
                el('qb-author-question').value = 'DEMO independent assessment';
                el('qb-author-options').value = 'Alpha\\nBravo';
                el('qb-author-correct').value = '1';
                el('qb-author-form').requestSubmit();
                el('ca-teacher-title').value = 'DEMO Android teacher fixture';
                el('ca-teacher-form').requestSubmit();
                window.androidAuthorCreated = true;
              }
              return el('ca-download-assignment').disabled || el('ca-download-key').disabled ? 'wait' : 'ready';
            })()
            """, "\"ready\"", 30_000, true));
        androidSaveAssessmentFixture("ca-download-assignment", "assessment.json", "pp-custom-assessment");
        androidSaveAssessmentFixture("ca-download-key", "teacher-key.json", "pp-custom-assessment-key");

        assertEquals("\"ready\"", pollJs("""
            (() => {
              if (window.androidAssessmentJournalReady) {
                return !document.getElementById('ca-download-journal').disabled ? 'ready' : 'wait';
              }
              const paper = JSON.parse(window.androidTeacherPaper);
              const tick = Date.now();
              const report = {kind:'pp-custom-assessment-report',version:1,assignmentId:paper.id,
                code:'ANDROID-DEMO',startedAt:tick,finishedAt:tick,status:'completed',answers:{}};
              const data = new DataTransfer();
              data.items.add(new File([JSON.stringify(report)],'synthetic-report.json',{type:'application/json'}));
              const input = document.getElementById('ca-report-file');
              input.files = data.files;
              input.dispatchEvent(new Event('change'));
              window.androidAssessmentJournalReady = true;
              return 'wait';
            })()
            """, "\"ready\"", 10_000, true));
        byte[] gradebookBytes = androidSaveAssessmentFixture(
            "ca-download-journal", "assessment-gradebook.json", "pp-custom-assessment-journal");
        String backup = new String(gradebookBytes, StandardCharsets.UTF_8);
        assertArrayEquals(gradebookBytes, backup.getBytes(StandardCharsets.UTF_8));
        restoreGradebookThroughPicker(teacherUrl, backup);
    }

    private void restoreGradebookThroughPicker(String teacherUrl, String backup) throws Exception {
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        activityRule.getScenario().onActivity(activity -> webView(activity).reload());
        assertEquals("The exported fixture must not have been persisted yet", "\"ready\"", pollJs("""
            (() => {
              const persist = document.getElementById('ca-persist');
              const table = document.querySelector('#ca-gradebook tbody');
              return document.readyState === 'complete' && !window.androidAssessmentJournalReady
                && !!document.getElementById('ca-restore') && persist && !persist.checked
                && table && table.rows.length === 0
                && localStorage.getItem('pp-custom-assessment-journal-v1') === null
                ? 'ready' : 'wait';
            })()
            """, "\"ready\"", 20_000, true));

        assertEquals("\"ready\"", pollJs(PIN_CONTROL.formatted(teacherUrl, "#ca-persist"),
            "\"ready\"", 10_000, true));
        tapFileInput(instrumentation);

        String restored = """
            (() => {
              const expected = JSON.parse(%s).entries[0];
              const rows = JSON.parse(localStorage.getItem('pp-custom-assessment-journal-v1') || '[]');
              const table = document.querySelector('#ca-gradebook tbody');
              const persist = document.getElementById('ca-persist');
              if (!persist?.checked || rows.length !== 1 || table?.rows.length !== 1) return 'wait';
              const row = rows[0], cells = table.rows[0].cells;
              const same = Object.keys(row).length === Object.keys(expected).length
                && Object.keys(expected).every(key => row[key] === expected[key]);
              return same && cells[1].textContent === expected.code
                && cells[2].textContent === expected.score + '/' + expected.total
                && cells[4].textContent === String(expected.grade) ? 'ready' : 'wait';
            })()
            """.formatted(org.json.JSONObject.quote(backup));
        try {
            assertEquals("\"ready\"", pollJs("""
                (() => {
                  const persist = document.getElementById('ca-persist');
                  if (!persist?.checked || persist.disabled
                      || localStorage.getItem('pp-custom-assessment-journal-v1') !== '[]') return 'wait';
                  persist.removeAttribute('style');
                  return 'ready';
                })()
                """, "\"ready\"", 10_000, true));
            assertEquals("\"ready\"", pollJs(PIN_CONTROL.formatted(teacherUrl, "#ca-restore"),
                "\"ready\"", 10_000, true));
            withPickedDocument("json", "application/json", backup, () ->
                assertEquals("Restoring the actual SAF save must store and render one grade",
                    "\"ready\"", pollJs(restored, "\"ready\"", 10_000, true)));

            withPickedDocument("json", "application/json", backup, () ->
                assertEquals("Importing the same backup twice must finish without adding another row",
                    "\"ready\"", pollJs("""
                        (() => {
                          const status = document.getElementById('ca-journal-status');
                          if (status?.dataset.state !== 'ok' ||
                              !/^(Новых записей нет[.]|No new entries[.]|没有新记录。)$/.test(status.textContent)) return 'wait';
                          window.androidGradebookDuplicateSeen = true;
                          return (%s);
                        })()
                        """.formatted(restored), "\"ready\"", 10_000, true)));

            activityRule.getScenario().onActivity(activity -> webView(activity).reload());
            assertEquals("The restored grade must persist across reload once, not twice",
                "\"ready\"", pollJs("window.androidGradebookDuplicateSeen ? 'wait' : (" + restored + ")",
                    "\"ready\"", 20_000, true));
        } finally {
            // The precondition above proved the isolated gradebook key was empty before this fixture.
            activityRule.getScenario().onActivity(activity -> webView(activity).evaluateJavascript(
                "localStorage.removeItem('pp-custom-assessment-journal-v1')", null));
        }
    }

    private byte[] androidSaveAssessmentFixture(String buttonId, String name, String kind) throws Exception {
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        assertEquals("\"ready\"", pollJs("""
            (() => {
              const action = document.getElementById('%s');
              if (!action || action.disabled || !action.getClientRects().length) return 'wait';
              if (window.androidTeacherPinned) window.androidTeacherPinned.removeAttribute('style');
              window.androidTeacherPinned = action;
              Object.assign(action.style,{position:'fixed',top:'25%%',left:'25%%',width:'50%%',height:'25%%',
                zIndex:'2147483647'});
              window.androidAssessmentOriginal = null;
              if (!window.androidAssessmentTapInstalled) {
                const original = URL.createObjectURL;
                URL.createObjectURL = function(blob) {
                  if (blob.type === 'application/json;charset=utf-8') blob.text().then(text => {
                    window.androidAssessmentOriginal = text;
                    if (JSON.parse(text).kind === 'pp-custom-assessment') window.androidTeacherPaper = text;
                  });
                  return original.call(this,blob);
                };
                window.androidAssessmentTapInstalled = true;
              }
              return 'ready';
            })()
            """.formatted(buttonId), "\"ready\"", 10_000, true));
        Context context = instrumentation.getTargetContext();
        ContentResolver resolver = context.getContentResolver();
        ContentValues info = new ContentValues();
        info.put(MediaStore.Downloads.DISPLAY_NAME, "firstaid-assessment-demo-" + UUID.randomUUID() + ".json");
        info.put(MediaStore.Downloads.MIME_TYPE, "application/json");
        info.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        Uri fixture = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, info);
        assertNotNull(fixture);
        int fixtureFlags = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
        try {
            context.grantUriPermission(context.getPackageName(), fixture, fixtureFlags);
            try (OutputStream out = resolver.openOutputStream(fixture, "wt")) { assertNotNull(out); }
            assertArrayEquals(new byte[0], readFixture(resolver, fixture));
            AtomicReference<Intent> observed = new AtomicReference<>();
            Instrumentation.ActivityMonitor monitor = new Instrumentation.ActivityMonitor() {
                @Override public Instrumentation.ActivityResult onStartActivity(Intent intent) {
                    if (!Intent.ACTION_CREATE_DOCUMENT.equals(intent.getAction())) return null;
                    observed.set(new Intent(intent));
                    return new Instrumentation.ActivityResult(Activity.RESULT_OK,
                        new Intent().setData(fixture).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION));
                }
            };
            instrumentation.addMonitor(monitor);
            try {
                tapFileInput(instrumentation);
                Intent picker = awaitPicker(observed);
                assertEquals(name, picker.getStringExtra(Intent.EXTRA_TITLE));
                assertEquals("application/json", picker.getType());
                assertEquals("\"ready\"", pollJs("window.androidAssessmentOriginal ? 'ready' : 'wait'", "\"ready\"", 5_000, true));
                CountDownLatch returned = new CountDownLatch(1);
                AtomicReference<String> encoded = new AtomicReference<>();
                activityRule.getScenario().onActivity(activity ->
                    webView(activity).evaluateJavascript("window.androidAssessmentOriginal", value -> {
                        encoded.set(value);
                        returned.countDown();
                    }));
                assertTrue(returned.await(5, TimeUnit.SECONDS));
                String json = new JSONArray("[" + encoded.get() + "]").getString(0);
                org.json.JSONObject model = new org.json.JSONObject(json);
                assertEquals(kind, model.getString("kind"));
                if (kind.equals("pp-custom-assessment")) assertFalse(model.has("correct") || model.has("thresholds"));
                if (kind.equals("pp-custom-assessment-key")) assertEquals(1, model.getJSONObject("correct").length());
                if (kind.equals("pp-custom-assessment-journal")) assertEquals(1, model.getJSONArray("entries").length());
                byte[] expected = json.getBytes(StandardCharsets.UTF_8);
                byte[] actual;
                long deadline = SystemClock.elapsedRealtime() + 8_000;
                do {
                    actual = readFixture(resolver, fixture);
                    if (actual.length >= expected.length) break;
                    SystemClock.sleep(120);
                } while (SystemClock.elapsedRealtime() < deadline);
                assertArrayEquals(expected, actual);
                // Leave the native operation with no pending bytes before the next trusted tap.
                instrumentation.waitForIdleSync();
                return actual;
            } finally {
                instrumentation.removeMonitor(monitor);
            }
        } finally {
            context.revokeUriPermission(fixture, fixtureFlags);
            resolver.delete(fixture, null, null);
        }
    }

    private static Intent awaitPicker(AtomicReference<Intent> observed) {
        long deadline = SystemClock.elapsedRealtime() + 10_000;
        while (observed.get() == null && SystemClock.elapsedRealtime() < deadline) SystemClock.sleep(80);
        Intent picker = observed.get();
        assertNotNull("A trusted click must open the native save document action", picker);
        return picker;
    }

    private static void assertJournalPicker(Intent picker) {
        assertTrue(picker.hasCategory(Intent.CATEGORY_OPENABLE));
        assertEquals("application/json", picker.getType());
        assertEquals("zhurnal-praktiki-backup.json", picker.getStringExtra(Intent.EXTRA_TITLE));
        assertEquals(0, picker.getFlags() & Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
    }

    private static byte[] readFixture(ContentResolver resolver, Uri fixture) throws Exception {
        try (InputStream input = resolver.openInputStream(fixture)) {
            assertNotNull(input);
            return input.readAllBytes();
        }
    }

    @FunctionalInterface
    private interface PickerAssertion { void run() throws Exception; }

    private void withPickedDocument(String extension, String mime, String contents, PickerAssertion check)
            throws Exception {
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        Context context = instrumentation.getTargetContext();
        ContentResolver resolver = context.getContentResolver();
        String name = "firstaid-dummy-" + UUID.randomUUID() + "." + extension;
        ContentValues info = new ContentValues();
        info.put(MediaStore.Downloads.DISPLAY_NAME, name);
        info.put(MediaStore.Downloads.MIME_TYPE, mime);
        info.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        info.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri fixture = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, info);
        assertNotNull("Could not create dummy download", fixture);
        try {
            try (OutputStream out = resolver.openOutputStream(fixture)) {
                assertNotNull(out);
                out.write(contents.getBytes(StandardCharsets.UTF_8));
            }
            ContentValues complete = new ContentValues();
            complete.put(MediaStore.Downloads.IS_PENDING, 0);
            assertEquals(1, resolver.update(fixture, complete, null, null));

            // A real content URI and an explicit temporary read grant isolate the return path
            // from DocumentsUI's locale, directory state, and presentation.
            context.grantUriPermission(context.getPackageName(), fixture, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            assertEquals("The fixture must exercise the explicit read-grant path", PackageManager.PERMISSION_GRANTED,
                context.checkUriPermission(fixture, android.os.Process.myPid(), android.os.Process.myUid(),
                    Intent.FLAG_GRANT_READ_URI_PERMISSION));
            AtomicBoolean opened = new AtomicBoolean();
            Instrumentation.ActivityMonitor monitor = new Instrumentation.ActivityMonitor() {
                @Override public Instrumentation.ActivityResult onStartActivity(Intent intent) {
                    if (!Intent.ACTION_OPEN_DOCUMENT.equals(intent.getAction())) return null;
                    opened.set(true);
                    Intent selected = new Intent().setData(fixture)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    return new Instrumentation.ActivityResult(Activity.RESULT_OK, selected);
                }
            };
            instrumentation.addMonitor(monitor);
            try {
                tapFileInput(instrumentation);
                check.run();
                assertTrue("A real HTML input must request the native document picker", opened.get());
            } finally {
                instrumentation.removeMonitor(monitor);
            }
        } finally {
            context.revokeUriPermission(fixture, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            resolver.delete(fixture, null, null);
        }
    }

    private WebView webView(MainActivity activity) {
        ViewGroup content = activity.findViewById(android.R.id.content);
        return (WebView) content.getChildAt(0);
    }

    private String pollJs(String script, String expected, long timeout) throws Exception {
        return pollJs(script, expected, timeout, false);
    }

    private String pollJs(String script, String expected, long timeout, boolean allowSlowStartup) throws Exception {
        long deadline = SystemClock.elapsedRealtime() + timeout;
        String lastResult = null;
        do {
            CountDownLatch returned = new CountDownLatch(1);
            AtomicReference<String> result = new AtomicReference<>();
            activityRule.getScenario().onActivity(activity ->
                webView(activity).evaluateJavascript(script, value -> {
                    result.set(value);
                    returned.countDown();
                }));
            long waitMillis = Math.max(1, Math.min(3_000, deadline - SystemClock.elapsedRealtime()));
            boolean answered = returned.await(waitMillis, TimeUnit.MILLISECONDS);
            if (!allowSlowStartup) assertTrue("WebView did not return script result", answered);
            if (answered) {
                lastResult = result.get();
                if (expected.equals(lastResult)) return lastResult;
            }
            SystemClock.sleep(150);
        } while (SystemClock.elapsedRealtime() < deadline);
        return lastResult;
    }

    private void tapFileInput(Instrumentation instrumentation) {
        int[] point = new int[2];
        activityRule.getScenario().onActivity(activity -> {
            WebView webView = webView(activity);
            webView.getLocationOnScreen(point);
            point[0] += webView.getWidth() / 2;
            point[1] += webView.getHeight() * 35 / 100;
        });
        long now = SystemClock.uptimeMillis();
        for (int action : new int[] { MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP }) {
            MotionEvent event = MotionEvent.obtain(now, SystemClock.uptimeMillis(),
                action, point[0], point[1], 0);
            try { instrumentation.sendPointerSync(event); }
            finally { event.recycle(); }
        }
    }

}
