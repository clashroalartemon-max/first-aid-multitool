package ru.firstaid.police;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintManager;
import android.util.Base64;
import android.view.View;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.util.*;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static final String ROOT="/first-aid-multitool/";
    private static final int IMPORT=41, EXPORT=42;
    private WebView web;
    private WebMessagePort channel;
    private ValueCallback<Uri[]> picker;
    private byte[] outgoing;
    private boolean printing;
    private String bridge;
    private int epoch;

    private static boolean local(Uri u) {
        return u!=null && "https".equals(u.getScheme()) && "appassets.androidplatform.net".equals(u.getEncodedAuthority())
            && u.getEncodedPath()!=null && u.getEncodedPath().startsWith(ROOT)
            && !u.getEncodedPath().contains("..") && u.getEncodedPath().matches("/[A-Za-z0-9_./-]*");
    }
    private static String type(String name) {
        String ext=name.substring(name.lastIndexOf('.')+1);
        switch(ext) {
            case "html":return "text/html";
            case "js":return "text/javascript";
            case "json":return "application/json";
            case "css":return "text/css";
            case "webmanifest":return "application/manifest+json";
            case "svg":return "image/svg+xml";
            case "png":return "image/png";
            case "woff2":return "font/woff2";
            case "wav":return "audio/wav";
            case "webm":return "video/webm";
            case "md":return "text/plain";
            default:return "application/octet-stream";
        }
    }
    private WebResourceResponse asset(Uri u) {
        if (local(u)) {
            String path=u.getEncodedPath().substring(ROOT.length());
            if(path.isEmpty())path="index.html";
            try {
                String mime=type(path);
                Map<String,String> headers=new HashMap<>();
                headers.put("X-Content-Type-Options","nosniff");
                headers.put("Cache-Control","no-store");
                headers.put("X-Frame-Options","DENY");
                return new WebResourceResponse(mime,mime.startsWith("text/")?"UTF-8":null,200,"OK",headers,getAssets().open("www/"+path));
            } catch (IOException ignored) {}
        }
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    private void toast(String msg){Toast.makeText(this,msg,Toast.LENGTH_LONG).show();}
    private void disconnect(){
        epoch++;
        if(channel!=null){channel.close();channel=null;}
        if(picker!=null){picker.onReceiveValue(null);picker=null;}
        printing=false;
    }
    private void connect(String url){
        if(!local(Uri.parse(url))||!url.equals(web.getUrl())||channel!=null)return;
        final int page=epoch;
        WebMessagePort[] ports=web.createWebMessageChannel();
        channel=ports[0];
        channel.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
            @Override public void onMessage(WebMessagePort port,WebMessage message) {
                if(page!=epoch||port!=channel||web==null||web.getUrl()==null||!local(Uri.parse(web.getUrl())))return;
                String s=message.getData();
                if(s==null||s.length()>3000000){toast("Файл слишком велик.");return;}
                if("print".equals(s)){printPage();return;}
                if("error".equals(s)){toast("Не удалось подготовить файл. Допустимо до 2 МБ.");return;}
                if(outgoing!=null){toast("Завершите сохранение предыдущего файла.");return;}
                try {
                    JSONObject obj=new JSONObject(s);
                    String name=obj.getString("name");
                    if(!name.matches("[\\p{L}0-9 _().-]{1,140}\\.(json|csv|tsv|txt|pdf|html|svg|png|webm|wav|vtt|md|zip)"))throw new IOException();
                    byte[] bytes=Base64.decode(obj.getString("data"),Base64.DEFAULT);
                    if(bytes.length>2097152)throw new IOException();
                    Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(name.endsWith(".json")?"application/json":"application/octet-stream").putExtra(Intent.EXTRA_TITLE,name);
                    outgoing=bytes;startActivityForResult(save,EXPORT);
                }catch(Exception e){outgoing=null;toast("Не удалось открыть диалог сохранения.");}
            }
        });
        web.evaluateJavascript(bridge,ignored->{
            if(page==epoch&&web!=null&&channel==ports[0])web.postWebMessage(new WebMessage("firstaid-port",new WebMessagePort[]{ports[1]}),Uri.parse(ORIGIN));
            else ports[1].close();
        });
    }
    private void printPage(){
        try{
            PrintManager printer=(PrintManager)getSystemService(PRINT_SERVICE);
            printing=true;
            printer.print("Первая помощь",web.createPrintDocumentAdapter("Первая помощь"),null);
        }catch(RuntimeException e){endPrint();toast("Системная печать недоступна.");}
    }
    private void endPrint(){
        if(printing&&web!=null)web.evaluateJavascript("window.dispatchEvent(new Event('afterprint'))",null);
        printing=false;
    }
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        try(BufferedReader in=new BufferedReader(new InputStreamReader(getAssets().open("bridge.js"),"UTF-8"))){
            StringBuilder js=new StringBuilder();String line;
            while((line=in.readLine())!=null)js.append(line).append('\n');
            // Both website download panels should identify the installed app offline.
            bridge="(function(){for(const id of ['android','android-footer']){"
                    +"const panel=document.getElementById(id);if(!panel)continue;"
                    +"const version=document.createElement('strong');version.textContent="
                    +JSONObject.quote("Android " + BuildConfig.VERSION_NAME + " (" + BuildConfig.VERSION_CODE + ")")
                    +";panel.className='installed-version';panel.replaceChildren(version);}})();\n"+js.toString();
        }catch(IOException e){toast("Не удалось открыть комплект.");finish();return;}
        web=new WebView(this);
        web.setBackgroundColor(Color.rgb(238,242,249));web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setBlockNetworkLoads(true);
        s.setSupportZoom(true);s.setBuiltInZoomControls(true);s.setDisplayZoomControls(false);
        s.setUseWideViewPort(true);s.setLoadWithOverviewMode(true);
        s.setMediaPlaybackRequiresUserGesture(true);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(picker!=null||outgoing!=null||view.getUrl()==null||!local(Uri.parse(view.getUrl())))return false;
                picker=cb;
                Intent open=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try{startActivityForResult(open,IMPORT);}catch(RuntimeException e){picker=null;cb.onReceiveValue(null);toast("Выбор файла недоступен.");}
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                return asset(req.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
                Uri u=req.getUrl();
                if(local(u))return false;
                if(req.isForMainFrame()&&req.hasGesture()&&("https".equals(u.getScheme())||"mailto".equals(u.getScheme())||"tel".equals(u.getScheme()))){
                    try{startActivity(new Intent("tel".equals(u.getScheme())?Intent.ACTION_DIAL:Intent.ACTION_VIEW,u));}
                    catch(RuntimeException e){toast("Нет приложения для открытия ссылки.");}
                }
                return true;
            }
            @Override public void onPageStarted(WebView view,String url,Bitmap icon){disconnect();}
            @Override public void onPageFinished(WebView view,String url){connect(url);}
        });
        setContentView(web);
        if (state == null) web.loadUrl(ORIGIN + ROOT + "index.html?launch=android");
        else if (web.restoreState(state) == null) web.loadUrl(ORIGIN + ROOT + "index.html");
    }
    @Override protected void onActivityResult(int code,int result,Intent data) {
        super.onActivityResult(code,result,data);
        if(code==IMPORT&&picker!=null){
            ValueCallback<Uri[]> cb=picker;picker=null;
            List<Uri> list=new ArrayList<>();
            if(result==RESULT_OK&&data!=null){
                if(data.getClipData()!=null){
                    for(int i=0;i<Math.min(64,data.getClipData().getItemCount());i++)list.add(data.getClipData().getItemAt(i).getUri());
                }else if(data.getData()!=null)list.add(data.getData());
            }
            list.removeIf(u->u==null||!"content".equals(u.getScheme()));
            cb.onReceiveValue(list.isEmpty()?null:list.toArray(new Uri[0]));
        }
        if(code==EXPORT){
            final byte[] bytes=outgoing;outgoing=null;
            if(result!=RESULT_OK)return;
            Uri u=data==null?null:data.getData();
            if(u==null||!"content".equals(u.getScheme())||bytes==null){toast("Выберите файл заново.");return;}
            new Thread(()->{
                try{
                    try(OutputStream out=getContentResolver().openOutputStream(u,"wt")){
                        if(out==null)throw new IOException();out.write(bytes);
                    }
                    runOnUiThread(()->toast("Файл сохранён."));
                }catch(Exception e){runOnUiThread(()->toast("Запись не удалась. Сохраните ещё раз."));}
            }).start();
        }
    }
    @Override public void onBackPressed(){if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();}
    @Override protected void onPause(){if(web!=null)web.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();if(web!=null){web.onResume();endPrint();}}
    @Override protected void onSaveInstanceState(Bundle state){if(web!=null)web.saveState(state);super.onSaveInstanceState(state);}
    @Override protected void onDestroy(){disconnect();outgoing=null;if(web!=null){web.stopLoading();web.setWebChromeClient(null);web.setWebViewClient(null);web.destroy();web=null;}super.onDestroy();}
}
