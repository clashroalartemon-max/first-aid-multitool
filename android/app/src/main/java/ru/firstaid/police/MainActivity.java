package ru.firstaid.police;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewAssetLoader;

public final class MainActivity extends Activity {
    private static final String APP_HOST = "clashroalartemon-max.github.io";
    private static final String START_URL = "https://" + APP_HOST + "/assets/www/index.html";
    private static final int OPEN_DOCUMENT_REQUEST = 41;
    private WebView webView;
    private ValueCallback<Uri[]> pendingDocument;
    private String pendingDocumentPage;
    private WebViewAssetLoader assetLoader;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        configureSystemBars();
        assetLoader = new WebViewAssetLoader.Builder()
            .setDomain(APP_HOST)
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(238, 242, 249));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        // Allow Android users to pinch-zoom without overlaying deprecated zoom buttons.
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setTextZoom(100);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) settings.setSafeBrowsingEnabled(true);

        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (pendingDocument != null || !isBundledPage(view.getUrl())
                        || params.getMode() != FileChooserParams.MODE_OPEN || params.isCaptureEnabled()) {
                    callback.onReceiveValue(null);
                    return true;
                }

                // Course files also use custom extensions (.task, .vault and .key). The
                // web importers own their format validation; do not filter them out by MIME.
                Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                pendingDocument = callback;
                pendingDocumentPage = view.getUrl();
                try {
                    startActivityForResult(picker, OPEN_DOCUMENT_REQUEST);
                } catch (ActivityNotFoundException | SecurityException unavailable) {
                    finishDocumentRequest(null);
                }
                return true;
            }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }
            @SuppressWarnings("deprecation")
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, String url) {
                return assetLoader.shouldInterceptRequest(Uri.parse(url));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleUrl(request.getUrl().toString());
            }
            @SuppressWarnings("deprecation")
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) { return handleUrl(url); }
            private boolean handleUrl(String url) {
                if (url == null) return true;
                if (isBundledPage(url)) return false;
                if (url.startsWith("https://") || url.startsWith("mailto:") || url.startsWith("tel:")) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
                    catch (Exception ignored) { }
                }
                return true;
            }
        });
        setContentView(webView);
        if (state != null && webView.restoreState(state) != null) return;
        webView.loadUrl(START_URL);
    }

    private static boolean isBundledPage(String url) {
        return url != null && url.startsWith("https://" + APP_HOST + "/assets/www/");
    }

    private void finishDocumentRequest(Uri result) {
        ValueCallback<Uri[]> callback = pendingDocument;
        pendingDocument = null;
        pendingDocumentPage = null;
        if (callback != null) callback.onReceiveValue(result == null ? null : new Uri[] { result });
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != OPEN_DOCUMENT_REQUEST || pendingDocument == null) return;

        Uri result = resultCode == RESULT_OK && data != null ? data.getData() : null;
        if (result != null && (!"content".equals(result.getScheme())
                || webView == null || !pendingDocumentPage.equals(webView.getUrl())
                || checkUriPermission(result, android.os.Process.myPid(), android.os.Process.myUid(),
                    Intent.FLAG_GRANT_READ_URI_PERMISSION) != PackageManager.PERMISSION_GRANTED)) {
            result = null;
        }
        finishDocumentRequest(result);
    }

    private void configureSystemBars() {
        Window window = getWindow();
        window.setStatusBarColor(Color.rgb(11, 37, 69));
        window.setNavigationBarColor(Color.rgb(11, 37, 69));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) window.setDecorFitsSystemWindows(true);
    }
    @Override public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack(); else super.onBackPressed();
    }
    @Override protected void onPause() { if (webView != null) webView.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (webView != null) webView.onResume(); }
    @Override protected void onSaveInstanceState(Bundle out) { if (webView != null) webView.saveState(out); super.onSaveInstanceState(out); }
    @Override public void onConfigurationChanged(Configuration config) { super.onConfigurationChanged(config); configureSystemBars(); }
    @Override protected void onDestroy() {
        finishDocumentRequest(null);
        if (webView != null) { webView.stopLoading(); webView.setWebChromeClient(null); webView.setWebViewClient(null); webView.destroy(); webView = null; }
        super.onDestroy();
    }
}
