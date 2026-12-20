package ru.firstaid.police;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.app.Instrumentation;
import android.app.UiAutomation;
import android.content.ContentResolver;
import android.content.ContentValues;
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
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Rule;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
@SdkSuppress(minSdkVersion = 29) // MediaStore Downloads is used to create an isolated dummy fixture.
public final class MainActivityDocumentReadTest {
    private static final String FILE_CONTENT = "FirstAid-SAF-Read";
    private static final String PAGE_URL = "https://clashroalartemon-max.github.io/assets/www/index.html";
    private static final String INSTALL_TEST_INPUT = """
        (() => {
          if (location.href !== '%s' || document.readyState !== 'complete') return 'wait';
          if (document.getElementById('android-document-test')) return 'ready';
          const input = document.createElement('input');
          input.id = 'android-document-test';
          input.type = 'file';
          input.style.position = 'fixed';
          input.style.top = '25%%';
          input.style.left = '25%%';
          input.style.width = '50%%';
          input.style.height = '25%%';
          input.style.zIndex = '2147483647';
          input.addEventListener('change', async () => {
            try { window.androidDocumentTestResult = await input.files[0].text(); }
            catch (e) { window.androidDocumentTestResult = 'read failed: ' + e; }
          });
          document.body.append(input);
          return 'ready';
        })()
        """.formatted(PAGE_URL);

    @Rule
    public final ActivityScenarioRule<MainActivity> activityRule =
        new ActivityScenarioRule<>(MainActivity.class);

    @Test
    public void selectedDownloadCanBeReadByBundledWebView() throws Exception {
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        ContentResolver resolver = instrumentation.getTargetContext().getContentResolver();
        String name = "firstaid-dummy-" + UUID.randomUUID() + ".txt";
        ContentValues info = new ContentValues();
        info.put(MediaStore.Downloads.DISPLAY_NAME, name);
        info.put(MediaStore.Downloads.MIME_TYPE, "text/plain");
        info.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        info.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri fixture = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, info);
        assertNotNull("Could not create dummy download", fixture);
        try {
            try (OutputStream out = resolver.openOutputStream(fixture)) {
                assertNotNull(out);
                out.write(FILE_CONTENT.getBytes(StandardCharsets.UTF_8));
            }
            ContentValues complete = new ContentValues();
            complete.put(MediaStore.Downloads.IS_PENDING, 0);
            assertEquals(1, resolver.update(fixture, complete, null, null));

            assertEquals("Bundled page must prepare the HTML file input", "\"ready\"",
                pollJs(INSTALL_TEST_INPUT, "\"ready\"", 20_000));
            UiAutomation ui = instrumentation.getUiAutomation();
            tapFileInput(instrumentation);
            assertTrue("The system picker did not show the dummy download", selectDownload(ui, name));
            assertEquals("The selected document bytes must reach the WebView input", "\"" + FILE_CONTENT + "\"",
                pollJs("window.androidDocumentTestResult || 'waiting'", "\"" + FILE_CONTENT + "\"", 20_000));
        } finally {
            resolver.delete(fixture, null, null);
        }
    }

    private WebView webView(MainActivity activity) {
        ViewGroup content = activity.findViewById(android.R.id.content);
        return (WebView) content.getChildAt(0);
    }

    private String pollJs(String script, String expected, long timeout) throws Exception {
        long deadline = SystemClock.elapsedRealtime() + timeout;
        AtomicReference<String> result = new AtomicReference<>();
        do {
            CountDownLatch returned = new CountDownLatch(1);
            activityRule.getScenario().onActivity(activity ->
                webView(activity).evaluateJavascript(script, value -> {
                    result.set(value);
                    returned.countDown();
                }));
            assertTrue("WebView did not return script result", returned.await(3, TimeUnit.SECONDS));
            if (expected.equals(result.get())) break;
            SystemClock.sleep(150);
        } while (SystemClock.elapsedRealtime() < deadline);
        return result.get();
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

    private static boolean selectDownload(UiAutomation ui, String name) {
        long start = SystemClock.elapsedRealtime();
        boolean openedDrawer = false;
        long deadline = start + 25_000;
        do {
            AccessibilityNodeInfo root = ui.getRootInActiveWindow();
            if (root != null) {
                if (clickLabel(root, name)) return true;
                if (openedDrawer && clickLabel(root, "Downloads")) openedDrawer = false;
                else if (!openedDrawer && SystemClock.elapsedRealtime() > start + 3_000
                        && clickLabel(root, "Show roots")) openedDrawer = true;
            }
            SystemClock.sleep(250);
        } while (SystemClock.elapsedRealtime() < deadline);
        return false;
    }

    private static boolean clickLabel(AccessibilityNodeInfo node, String label) {
        if (label.contentEquals(node.getText() == null ? "" : node.getText())
                || label.contentEquals(node.getContentDescription() == null ? "" : node.getContentDescription())) {
            for (AccessibilityNodeInfo target = node; target != null; target = target.getParent()) {
                if (target.isClickable() && target.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return true;
            }
        }
        for (int i = 0; i < node.getChildCount(); i++) {
            AccessibilityNodeInfo child = node.getChild(i);
            if (child != null && clickLabel(child, label)) return true;
        }
        return false;
    }
}
