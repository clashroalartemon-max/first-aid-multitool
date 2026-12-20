package ru.firstaid.police;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertSame;
import static org.junit.Assert.assertTrue;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.test.ext.junit.rules.ActivityScenarioRule;
import androidx.test.filters.SdkSuppress;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.InputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Rule;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public final class MainActivityWebViewTest {
    private static final String PAGE_URL =
        "https://clashroalartemon-max.github.io/assets/www/index.html";
    private static final String LEARNER_URL =
        "https://clashroalartemon-max.github.io/assets/www/learner.html";
    private static final String READY = String.valueOf('"') + "ready" + '"';
    private static final String CHECK_PAGE = """
        (() => {
          if (location.href !== '%s') return 'URL: ' + location.href;
          if (document.readyState !== 'complete') return 'Waiting for document';
          if (document.documentElement.lang !== 'ru' ||
              !document.title.includes('Первая помощь') || !document.querySelector('main')) {
            return 'Russian home page was not rendered';
          }
          if (!document.querySelector('.android-bottom-nav a[aria-current="page"]')) {
            return 'Android navigation was not initialized';
          }
          if (!window.firstAidSmokeAlgorithm) {
            window.firstAidSmokeAlgorithm = 'Waiting for algorithm JSON';
            fetch('data/algorithm.json', {cache: 'no-store'})
              .then(response => {
                if (!response.ok) throw new Error('HTTP ' + response.status);
                return response.json();
              })
              .then(data => {
                window.firstAidSmokeAlgorithm =
                  data.id === 'alg-220n' && Array.isArray(data.nodes) && data.nodes.length > 0
                    ? 'ready' : 'Unexpected algorithm JSON';
              })
              .catch(error => {
                window.firstAidSmokeAlgorithm = String(error);
              });
          }
          return window.firstAidSmokeAlgorithm;
        })()
        """.formatted(PAGE_URL);

    @Rule
    public final ActivityScenarioRule<MainActivity> activityRule =
        new ActivityScenarioRule<>(MainActivity.class);

    @Test
    public void homePageAndAlgorithmLoadInWebView() throws Exception {
        try (InputStream algorithm = InstrumentationRegistry.getInstrumentation()
                .getTargetContext().getAssets().open("www/data/algorithm.json")) {
            assertTrue("The APK must contain the algorithm JSON", algorithm.read() != -1);
        }

        CountDownLatch finished = new CountDownLatch(1);
        AtomicReference<String> state = new AtomicReference<>();
        Handler handler = new Handler(Looper.getMainLooper());
        long deadline = SystemClock.elapsedRealtime() + TimeUnit.SECONDS.toMillis(35);

        activityRule.getScenario().onActivity(activity -> {
            ViewGroup content = activity.findViewById(android.R.id.content);
            assertTrue("Activity must display a WebView", content.getChildAt(0) instanceof WebView);
            WebView webView = (WebView) content.getChildAt(0);
            WebSettings settings = webView.getSettings();
            assertTrue(settings.getJavaScriptEnabled());
            assertTrue(settings.getDomStorageEnabled());
            assertFalse(settings.getAllowFileAccess());
            assertFalse(settings.getAllowContentAccess());
            assertTrue("Pinch zoom must stay enabled", settings.supportZoom());
            assertTrue("WebView zoom gestures need built-in zoom", settings.getBuiltInZoomControls());
            assertFalse("Deprecated on-screen zoom controls must stay hidden", settings.getDisplayZoomControls());
            assertEquals(WebSettings.MIXED_CONTENT_NEVER_ALLOW, settings.getMixedContentMode());

            Runnable poll = new Runnable() {
                @Override public void run() {
                    webView.evaluateJavascript(CHECK_PAGE, value -> {
                        state.set(value);
                        if ("\"ready\"".equals(value) || SystemClock.elapsedRealtime() >= deadline) {
                            finished.countDown();
                        } else {
                            handler.postDelayed(this, 250);
                        }
                    });
                }
            };
            poll.run();
        });

        assertTrue("WebView check timed out, last result: " + state.get(),
            finished.await(40, TimeUnit.SECONDS));
        assertEquals("WebView smoke check", "\"ready\"", state.get());
    }

    @Test
    @SdkSuppress(minSdkVersion = 26) // getWebChromeClient() is used only by the test.
    public void singleFileRequestOpensDocumentPickerAndCanBeCancelledTwice() throws Exception {
        AtomicReference<String> page = new AtomicReference<>();
        long deadline = SystemClock.elapsedRealtime() + TimeUnit.SECONDS.toMillis(20);
        do {
            activityRule.getScenario().onActivity(activity -> {
                ViewGroup content = activity.findViewById(android.R.id.content);
                page.set(((WebView) content.getChildAt(0)).getUrl());
            });
            if (PAGE_URL.equals(page.get())) break;
            SystemClock.sleep(100);
        } while (SystemClock.elapsedRealtime() < deadline);
        assertEquals("The bundled page must be loaded before testing imports", PAGE_URL, page.get());

        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        AtomicReference<Intent> opened = new AtomicReference<>();
        Instrumentation.ActivityMonitor monitor = new Instrumentation.ActivityMonitor() {
            @Override public Instrumentation.ActivityResult onStartActivity(Intent intent) {
                if (!Intent.ACTION_OPEN_DOCUMENT.equals(intent.getAction())) return null;
                opened.set(new Intent(intent));
                return new Instrumentation.ActivityResult(Activity.RESULT_CANCELED, null);
            }
        };
        instrumentation.addMonitor(monitor);
        try {
            for (int attempt = 0; attempt < 2; attempt++) {
                opened.set(null);
                CountDownLatch returned = new CountDownLatch(1);
                AtomicReference<Uri[]> chosen = new AtomicReference<>();
                activityRule.getScenario().onActivity(activity -> {
                    ViewGroup content = activity.findViewById(android.R.id.content);
                    WebView webView = (WebView) content.getChildAt(0);
                    assertTrue(webView.getWebChromeClient().onShowFileChooser(webView, uris -> {
                        chosen.set(uris);
                        returned.countDown();
                    }, new SingleDocumentParams()));
                });
                assertTrue("The canceled picker must resolve its WebView callback",
                    returned.await(5, TimeUnit.SECONDS));
                assertNull(chosen.get());
                Intent intent = opened.get();
                assertNotNull("The system picker must launch on each request", intent);
                assertTrue(intent.hasCategory(Intent.CATEGORY_OPENABLE));
                assertEquals("*/*", intent.getType()); // Custom course file extensions are supported.
                assertEquals(Intent.FLAG_GRANT_READ_URI_PERMISSION,
                    intent.getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION
                        | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                        | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION));
            }
        } finally {
            instrumentation.removeMonitor(monitor);
        }
    }

    private static WebView webView(Activity activity) {
        ViewGroup content = activity.findViewById(android.R.id.content);
        assertTrue("Activity must display a WebView", content.getChildAt(0) instanceof WebView);
        return (WebView) content.getChildAt(0);
    }

    private void awaitReady(String script, int expectedOrientation, String stage) throws Exception {
        long deadline = SystemClock.elapsedRealtime() + 20_000;
        String last = null;
        do {
            CountDownLatch returned = new CountDownLatch(1);
            AtomicReference<String> result = new AtomicReference<>();
            activityRule.getScenario().onActivity(activity -> {
                if (expectedOrientation != Configuration.ORIENTATION_UNDEFINED
                    && activity.getResources().getConfiguration().orientation != expectedOrientation) {
                    returned.countDown();
                    return;
                }
                webView(activity).evaluateJavascript(script, value -> {
                    result.set(value);
                    returned.countDown();
                });
            });
            long wait = Math.max(1, Math.min(1_000, deadline - SystemClock.elapsedRealtime()));
            if (returned.await(wait, TimeUnit.MILLISECONDS)) {
                if (READY.equals(result.get())) return;
                if (result.get() != null) last = result.get();
            }
            SystemClock.sleep(120);
        } while (SystemClock.elapsedRealtime() < deadline);
        throw new AssertionError(stage + " did not become ready; last result: " + last);
    }

    @Test
    public void systemBackAndRotationKeepBundledWebViewState() throws Exception {
        AtomicReference<Activity> originalActivity = new AtomicReference<>();
        AtomicReference<WebView> originalWebView = new AtomicReference<>();
        int[] originalRequest = new int[1];
        int[] originalOrientation = new int[1];
        activityRule.getScenario().onActivity(activity -> {
            originalActivity.set(activity);
            originalWebView.set(webView(activity));
            originalRequest[0] = activity.getRequestedOrientation();
            originalOrientation[0] = activity.getResources().getConfiguration().orientation;
        });
        String marker = "lifecycle-" + SystemClock.elapsedRealtime();
        String key = "pp-test-lifecycle-state";
        String checkHome = """
            (() => location.href === '%s' && document.readyState === 'complete'
                && sessionStorage.getItem('%s') === '%s' ? 'ready' : 'wait')()
            """.formatted(PAGE_URL, key, marker);
        awaitReady("""
            (() => { if (location.href !== '%s' || document.readyState !== 'complete') return 'wait';
              sessionStorage.setItem('%s','%s'); return 'ready'; })()
            """.formatted(PAGE_URL, key, marker), Configuration.ORIENTATION_UNDEFINED, "Bundled home");
        activityRule.getScenario().onActivity(activity -> webView(activity).loadUrl(LEARNER_URL));
        awaitReady("""
            (() => location.href === '%s' && document.readyState === 'complete'
                && document.querySelector('#learner-drop') ? 'ready' : 'wait')()
            """.formatted(LEARNER_URL), Configuration.ORIENTATION_UNDEFINED, "Learner page");
        InstrumentationRegistry.getInstrumentation().sendKeyDownUpSync(KeyEvent.KEYCODE_BACK);
        awaitReady(checkHome, Configuration.ORIENTATION_UNDEFINED, "System Back and saved state");

        boolean toLandscape = originalOrientation[0] != Configuration.ORIENTATION_LANDSCAPE;
        int target = toLandscape ? Configuration.ORIENTATION_LANDSCAPE : Configuration.ORIENTATION_PORTRAIT;
        int request = toLandscape ? ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
        try {
            activityRule.getScenario().onActivity(activity -> activity.setRequestedOrientation(request));
            String rotated = """
                (() => location.href === '%s' && document.readyState === 'complete'
                    && sessionStorage.getItem('%s') === '%s'
                    && matchMedia('(orientation: %s)').matches ? 'ready' : 'wait')()
                """.formatted(PAGE_URL, key, marker, toLandscape ? "landscape" : "portrait");
            awaitReady(rotated, target, "Rotated WebView and saved state");
            activityRule.getScenario().onActivity(activity -> {
                assertSame("Configuration change must retain the Activity", originalActivity.get(), activity);
                assertSame("Configuration change must retain the WebView", originalWebView.get(), webView(activity));
            });
        } finally {
            activityRule.getScenario().onActivity(activity -> activity.setRequestedOrientation(originalRequest[0]));
        }
    }

    private static final class SingleDocumentParams extends WebChromeClient.FileChooserParams {
        @Override public int getMode() { return MODE_OPEN; }
        @Override public String[] getAcceptTypes() { return new String[] { "application/json" }; }
        @Override public boolean isCaptureEnabled() { return false; }
        @Override public CharSequence getTitle() { return null; }
        @Override public String getFilenameHint() { return null; }
        @Override public Intent createIntent() { return new Intent(Intent.ACTION_GET_CONTENT); }
    }
}
