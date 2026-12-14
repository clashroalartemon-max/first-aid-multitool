package ru.firstaid.police;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.rule.ActivityTestRule;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Rule;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public final class MainActivityWebViewTest {
    @Rule
    public ActivityTestRule<MainActivity> activityRule = new ActivityTestRule<>(MainActivity.class);

    @Test
    public void localSiteAndJsonLoadThroughSecureAssetLoader() throws Exception {
        AtomicReference<WebView> webViewRef = new AtomicReference<>();
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> {
            View content = activityRule.getActivity().findViewById(android.R.id.content);
            assertTrue("Activity content must be a ViewGroup", content instanceof ViewGroup);
            View child = ((ViewGroup) content).getChildAt(0);
            assertTrue("Activity must display a WebView", child instanceof WebView);
            WebView webView = (WebView) child;
            assertTrue("JavaScript must be enabled for the static app", webView.getSettings().getJavaScriptEnabled());
            assertTrue("DOM storage must be enabled for local preferences", webView.getSettings().getDomStorageEnabled());
            assertFalse("Direct file access must remain disabled", webView.getSettings().getAllowFileAccess());
            assertFalse("Content-provider file access must remain disabled", webView.getSettings().getAllowContentAccess());
            webViewRef.set(webView);
        });

        WebView webView = webViewRef.get();
        assertNotNull("WebView should be available", webView);
        CountDownLatch loaded = new CountDownLatch(1);
        AtomicReference<String> pageState = new AtomicReference<>();
        long deadline = System.currentTimeMillis() + TimeUnit.SECONDS.toMillis(35);
        android.os.Handler handler = new android.os.Handler(android.os.Looper.getMainLooper());
        Runnable[] poll = new Runnable[1];
        poll[0] = () -> webView.evaluateJavascript(
            "JSON.stringify({" +
            "ready:document.readyState," +
            "title:document.title," +
            "lang:document.documentElement.lang," +
            "main:!!document.querySelector('main')," +
            "data:(function() {" +
            "var root=document.documentElement;" +
            "if (!root.getAttribute('data-android-data')) {" +
            "root.setAttribute('data-android-data','loading');" +
            "fetch('data/algorithm.json').then(function(r) {" +
            "if (!r.ok) throw new Error('HTTP ' + r.status); return r.json();" +
            "}).then(function(data) {" +
            "root.setAttribute('data-android-data', data ? 'ok' : 'empty');" +
            "}).catch(function() { root.setAttribute('data-android-data','failed'); });" +
            "}" +
            "return root.getAttribute('data-android-data');" +
            "})()" +
            "})",
            value -> {
                if (value != null && value.contains("Первая помощь") &&
                    value.contains("\"ready\":\"complete\"") &&
                    value.contains("\"lang\":\"ru\"") &&
                    value.contains("\"main\":true") &&
                    value.contains("\"data\":\"ok\"")) {
                    pageState.set(value);
                    loaded.countDown();
                } else if (System.currentTimeMillis() < deadline) {
                    handler.postDelayed(poll[0], 250);
                } else {
                    pageState.set(value);
                    loaded.countDown();
                }
            }
        );
        handler.post(poll[0]);

        assertTrue("WebView did not load the local page and JSON assets in time", loaded.await(40, TimeUnit.SECONDS));
        String state = pageState.get();
        assertNotNull("Page state must be reported", state);
        assertTrue("Expected First Aid page, Russian document language, main content and local JSON: " + state,
            state.contains("Первая помощь") &&
            state.contains("\"ready\":\"complete\"") &&
            state.contains("\"lang\":\"ru\"") &&
            state.contains("\"main\":true") &&
            state.contains("\"data\":\"ok\""));
    }
}
