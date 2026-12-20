package ru.firstaid.police;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.text.TextUtils;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.webkit.WebViewAssetLoader;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Arrays;

public final class MainActivity extends Activity {
    private static final String APP_HOST = "clashroalartemon-max.github.io";
    private static final String START_URL = "https://" + APP_HOST + "/assets/www/index.html";
    private static final int OPEN_DOCUMENT_REQUEST = 41;
    private static final String BUNDLED_ROOT = "https://" + APP_HOST + "/assets/www/";
    private static final String PRINT_ACTION = BUNDLED_ROOT + "__print_classroom_worksheet";
    private static final String JOURNAL_ACTION = BUNDLED_ROOT + "__save_classroom_journal";
    private static final String ASSIGNMENT_ACTION = BUNDLED_ROOT + "__save_classroom_assignment";
    private static final String MISSION_REPORT_ACTION = BUNDLED_ROOT + "__save_learner_mission_report";
    private static final String ASSESSMENT_ACTION = BUNDLED_ROOT + "__save_custom_assessment";
    private static final String ASSESSMENT_KEY_ACTION = BUNDLED_ROOT + "__save_custom_assessment_key";
    private static final String ASSESSMENT_GRADEBOOK_ACTION = BUNDLED_ROOT + "__save_custom_assessment_gradebook";
    private static final String ASSESSMENT_REPORT_ACTION = BUNDLED_ROOT + "__save_custom_assessment_report";
    private static final int ASSESSMENT_MAX = 256 * 1024;
    private static final int SAVE_JOURNAL_REQUEST = 42;
    private static final int JOURNAL_MAX = 1_000_000;
    private static final int JOURNAL_CHUNK = 16_384;
    private final Handler journalHandler = new Handler(Looper.getMainLooper());
    private JournalSave journalSave;
    private boolean journalWriting;
    private WebView webView;
    private WebView worksheetView;
    private boolean worksheetRequested;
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
            @Override public void onPageStarted(WebView view, String url, Bitmap icon) {
                discardJournal(journalSave);
            }
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }
            @SuppressWarnings("deprecation")
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, String url) {
                return assetLoader.shouldInterceptRequest(Uri.parse(url));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String requestedUrl = request.getUrl().toString();
                JsonExport export = JsonExport.fromAction(requestedUrl);
                if (export != null) {
                    if (request.isForMainFrame() && request.hasGesture()) requestJournalSave(export);
                    return true;
                }
                if (PRINT_ACTION.equals(request.getUrl().toString())) {
                    if (request.isForMainFrame() && request.hasGesture()) requestWorksheetPrint();
                    return true;
                }
                return handleUrl(request.getUrl().toString());
            }
            @SuppressWarnings("deprecation")
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) { return handleUrl(url); }
            private boolean handleUrl(String url) {
                if (url == null) return true;
                if (PRINT_ACTION.equals(url) || JsonExport.fromAction(url) != null) return true;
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

    private enum JsonExport {
        JOURNAL(JOURNAL_ACTION, "teachers.html", "zhurnal-praktiki-backup.json", null),
        ASSIGNMENT(ASSIGNMENT_ACTION, "teachers.html", "zadanie-kursantu.json", "pp-learner-assignment"),
        MISSION(MISSION_REPORT_ACTION, "scenarios.html", "otchet-missii.json", "pp-scenario-mission-result"),
        CONTROL(ASSESSMENT_ACTION, "teachers.html", "assessment.json", "pp-custom-assessment", ASSESSMENT_MAX),
        CONTROL_KEY(ASSESSMENT_KEY_ACTION, "teachers.html", "teacher-key.json", "pp-custom-assessment-key", ASSESSMENT_MAX),
        CONTROL_GRADEBOOK(ASSESSMENT_GRADEBOOK_ACTION, "teachers.html", "assessment-gradebook.json", "pp-custom-assessment-journal", ASSESSMENT_MAX),
        CONTROL_REPORT(ASSESSMENT_REPORT_ACTION, "learner.html", "assessment-report.json", "pp-custom-assessment-report", ASSESSMENT_MAX);

        final String action;
        final String page;
        final String file;
        final String kind;
        final int maxBytes;

        JsonExport(String action, String page, String file, String kind) {
            this(action, page, file, kind, JOURNAL_MAX);
        }

        JsonExport(String action, String page, String file, String kind, int maxBytes) {
            this.action = action;
            this.page = page;
            this.file = file;
            this.kind = kind;
            this.maxBytes = maxBytes;
        }

        static JsonExport fromAction(String url) {
            for (JsonExport export : values()) if (export.action.equals(url)) return export;
            return null;
        }
    }

    private static final class JournalSave {
        final String page;
        final JsonExport export;
        final long deadline = SystemClock.elapsedRealtime() + 8_000;
        byte[] bytes;
        int offset;
        boolean waitingForDestination;

        JournalSave(String page, JsonExport export) {
            this.page = page;
            this.export = export;
        }
    }

    private void requestJournalSave(JsonExport export) {
        if (journalSave != null || journalWriting || webView == null || isFinishing() || isDestroyed()) return;
        String page = webView.getUrl();
        if (page == null || !(BUNDLED_ROOT + export.page).equals(page.split("[?#]", 2)[0])) return;
        JournalSave save = new JournalSave(page, export);
        journalSave = save;
        journalHandler.postDelayed(() -> {
            if (journalSave == save && !save.waitingForDestination) failJournal(save);
        }, 8_000);
        readJournalMetadata(save);
    }

    private boolean journalOnSamePage(JournalSave save) {
        return journalSave == save && webView != null && save.page.equals(webView.getUrl());
    }

    private void readJournalMetadata(JournalSave save) {
        if (!journalOnSamePage(save)) return;
        if (SystemClock.elapsedRealtime() >= save.deadline) { failJournal(save); return; }
        webView.evaluateJavascript("window.__firstAidJournalRead?.('metadata')", result -> {
            if (!journalOnSamePage(save)) return;
            if ("\"waiting\"".equals(result)) {
                journalHandler.postDelayed(() -> readJournalMetadata(save), 60);
                return;
            }
            try {
                int size = Integer.parseInt(result);
                if (size < 1 || size > save.export.maxBytes) { failJournal(save); return; }
                save.bytes = new byte[size];
                readJournalChunk(save);
            } catch (NumberFormatException invalid) { failJournal(save); }
        });
    }

    private void readJournalChunk(JournalSave save) {
        if (!journalOnSamePage(save)) return;
        if (SystemClock.elapsedRealtime() >= save.deadline) { failJournal(save); return; }
        if (save.offset == save.bytes.length) {
            if (save.export.kind != null && !isTypedDocument(save.bytes, save.export.kind)) { failJournal(save); return; }
            clearJournalScript(save);
            Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/json")
                .putExtra(Intent.EXTRA_TITLE, save.export.file)
                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            save.waitingForDestination = true;
            try { startActivityForResult(picker, SAVE_JOURNAL_REQUEST); }
            catch (ActivityNotFoundException | SecurityException unavailable) { failJournal(save); }
            return;
        }
        webView.evaluateJavascript("window.__firstAidJournalRead?.('chunk'," + save.offset + ")", result -> {
            if (!journalOnSamePage(save)) return;
            byte[] chunk = null;
            try {
                String encoded = new JSONArray("[" + result + "]").getString(0);
                if (encoded.length() > 22_000) throw new IllegalArgumentException();
                chunk = Base64.decode(encoded, Base64.NO_WRAP);
                if (chunk.length != Math.min(JOURNAL_CHUNK, save.bytes.length - save.offset)) {
                    throw new IllegalArgumentException();
                }
                System.arraycopy(chunk, 0, save.bytes, save.offset, chunk.length);
                save.offset += chunk.length;
                readJournalChunk(save);
            } catch (JSONException | IllegalArgumentException invalid) {
                failJournal(save);
            } finally {
                if (chunk != null) Arrays.fill(chunk, (byte) 0);
            }
        });
    }

    private static boolean isTypedDocument(byte[] bytes, String kind) {
        try {
            JSONObject data = new JSONObject(new String(bytes, java.nio.charset.StandardCharsets.UTF_8));
            return kind.equals(data.optString("kind")) && data.optInt("version", -1) == 1;
        } catch (JSONException invalid) {
            return false;
        }
    }

    private void clearJournalScript(JournalSave save) {
        if (journalOnSamePage(save)) webView.evaluateJavascript("window.__firstAidJournalRead?.('clear')", null);
    }

    private void discardJournal(JournalSave save) {
        if (save == null || journalSave != save) return;
        clearJournalScript(save);
        journalSave = null;
        if (save.bytes != null) Arrays.fill(save.bytes, (byte) 0);
    }

    private void failJournal(JournalSave save) {
        discardJournal(save);
        showJournalResult(false, save.export);
    }

    private void recordJournalDestination(int resultCode, Intent data) {
        JournalSave save = journalSave;
        if (save == null || !save.waitingForDestination) return;
        if (resultCode != RESULT_OK || data == null || !journalOnSamePage(save)) {
            discardJournal(save);
            return;
        }
        Uri destination = data.getData();
        if (destination == null || !"content".equals(destination.getScheme()) || destination.getAuthority() == null
                || checkUriPermission(destination, android.os.Process.myPid(), android.os.Process.myUid(),
                    Intent.FLAG_GRANT_WRITE_URI_PERMISSION) != PackageManager.PERMISSION_GRANTED) {
            failJournal(save);
            return;
        }
        byte[] snapshot = save.bytes;
        save.bytes = null;
        discardJournal(save);
        journalWriting = true;
        new Thread(() -> {
            boolean success = false;
            try {
                try (OutputStream output = getContentResolver().openOutputStream(destination, "wt")) {
                    if (output == null) throw new IOException("No document stream");
                    output.write(snapshot);
                }
                success = true;
            } catch (IOException | SecurityException | IllegalArgumentException unavailable) {
                // A failed provider write is not a successful save; nothing is sent elsewhere.
            } finally {
                Arrays.fill(snapshot, (byte) 0);
                boolean saved = success;
                runOnUiThread(() -> {
                    journalWriting = false;
                    showJournalResult(saved, save.export);
                });
            }
        }, "firstaid-journal-save").start();
    }

    private void showJournalResult(boolean saved, JsonExport export) {
        if (isFinishing() || isDestroyed()) return;
        String label = switch (export) {
            case ASSIGNMENT -> saved ? "Файл задания сохранён." : "Не удалось сохранить файл задания.";
            case MISSION -> saved ? "Отчёт курсанта сохранён." : "Не удалось сохранить отчёт курсанта.";
            case JOURNAL -> saved ? "Резервная копия JSON сохранена." : "Не удалось сохранить резервную копию JSON.";
            case CONTROL -> saved ? "Контрольная сохранена." : "Не удалось сохранить контрольную.";
            case CONTROL_KEY -> saved ? "Ключ преподавателя сохранён." : "Не удалось сохранить ключ преподавателя.";
            case CONTROL_GRADEBOOK -> saved ? "Журнал контрольных сохранён." : "Не удалось сохранить журнал контрольных.";
            case CONTROL_REPORT -> saved ? "Отчёт о контрольной сохранён." : "Не удалось сохранить отчёт о контрольной.";
        };
        Toast.makeText(this, label, Toast.LENGTH_SHORT).show();
    }

    private void requestWorksheetPrint() {
        if (worksheetRequested || worksheetView != null || webView == null) return;
        String page = webView.getUrl();
        if (page == null || !(BUNDLED_ROOT + "teachers.html").equals(page.split("[?#]", 2)[0])) return;
        worksheetRequested = true;
        webView.evaluateJavascript("""
            (() => {
              const area = document.getElementById('pc-print-area');
              const rows = area?.querySelectorAll('tr');
              if (!rows || !rows.length || rows.length > 61) return null;
              const worksheet = [];
              for (const row of rows) {
                if (!row.cells.length || row.cells.length > 20) return null;
                worksheet.push(Array.from(row.cells, cell => cell.textContent.trim().slice(0, 160)));
              }
              return { details: (area.querySelector('p')?.textContent || '').slice(0, 240), rows: worksheet };
            })()
            """, result -> {
                worksheetRequested = false;
                if (webView == null || !page.equals(webView.getUrl())) return;
                try {
                    renderWorksheet(new JSONObject(result));
                } catch (JSONException | IllegalArgumentException badData) {
                    Toast.makeText(this, "Не удалось подготовить лист для печати.", Toast.LENGTH_SHORT).show();
                }
            });
    }

    private void renderWorksheet(JSONObject worksheet) throws JSONException {
        JSONArray rows = worksheet.getJSONArray("rows");
        if (rows.length() < 1 || rows.length() > 61) throw new IllegalArgumentException();
        StringBuilder html = new StringBuilder("<!doctype html><meta charset='utf-8'>"
            + "<style>body{font:12pt sans-serif;color:#111}table{border-collapse:collapse;width:100%}"
            + "td,th{border:1px solid #444;padding:5px;overflow-wrap:anywhere}</style>"
            + "<h1>Лист оценивания практических навыков</h1><p>");
        appendPrintText(html, worksheet.getString("details"), 240);
        html.append("</p><table>");
        for (int i = 0; i < rows.length(); i++) {
            JSONArray cells = rows.getJSONArray(i);
            if (cells.length() < 1 || cells.length() > 20) throw new IllegalArgumentException();
            String tag = i == 0 ? "th" : "td";
            html.append("<tr>");
            for (int j = 0; j < cells.length(); j++) {
                html.append('<').append(tag).append('>');
                appendPrintText(html, cells.getString(j), 160);
                html.append("</").append(tag).append('>');
            }
            html.append("</tr>");
        }
        html.append("</table><p>Учебная форма. Не является документом о квалификации или медицинской аттестации.</p>");
        WebView output = new WebView(this);
        worksheetView = output;
        WebSettings settings = output.getSettings();
        settings.setJavaScriptEnabled(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        output.setWebViewClient(new WebViewClient() {
            private boolean submitted;
            @Override public void onPageFinished(WebView view, String url) {
                if (submitted || worksheetView != output || isFinishing() || isDestroyed()) return;
                submitted = true;
                PrintManager manager = getSystemService(PrintManager.class);
                if (manager == null) {
                    releaseWorksheetView(output);
                    Toast.makeText(MainActivity.this, "Служба печати Android недоступна.", Toast.LENGTH_SHORT).show();
                    return;
                }
                String name = "Лист оценивания";
                PrintDocumentAdapter adapter = output.createPrintDocumentAdapter(name);
                try {
                    manager.print(name, new PrintDocumentAdapter() {
                        @Override public void onStart() { adapter.onStart(); }
                        @Override public void onLayout(PrintAttributes oldAttrs, PrintAttributes newAttrs,
                                CancellationSignal cancel, LayoutResultCallback callback, Bundle extras) {
                            adapter.onLayout(oldAttrs, newAttrs, cancel, callback, extras);
                        }
                        @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor fd,
                                CancellationSignal cancel, WriteResultCallback callback) {
                            adapter.onWrite(pages, fd, cancel, callback);
                        }
                        @Override public void onFinish() {
                            try { adapter.onFinish(); } finally { releaseWorksheetView(output); }
                        }
                    }, null);
                } catch (IllegalStateException unavailable) {
                    releaseWorksheetView(output);
                    Toast.makeText(MainActivity.this, "Служба печати Android недоступна.", Toast.LENGTH_SHORT).show();
                }
            }
        });
        output.loadDataWithBaseURL(null, html.toString(), "text/html", "UTF-8", null);
    }

    private static void appendPrintText(StringBuilder out, String text, int limit) {
        out.append(TextUtils.htmlEncode(text.substring(0, Math.min(text.length(), limit))));
    }

    private void releaseWorksheetView(WebView output) {
        if (worksheetView != output) return;
        worksheetView = null;
        output.destroy();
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
        if (requestCode == SAVE_JOURNAL_REQUEST) { recordJournalDestination(resultCode, data); return; }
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
        discardJournal(journalSave);
        journalHandler.removeCallbacksAndMessages(null);
        if (worksheetView != null) releaseWorksheetView(worksheetView);
        if (webView != null) { webView.stopLoading(); webView.setWebChromeClient(null); webView.setWebViewClient(null); webView.destroy(); webView = null; }
        super.onDestroy();
    }
}
