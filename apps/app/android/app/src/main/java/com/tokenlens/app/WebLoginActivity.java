package com.tokenlens.app;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;
import androidx.appcompat.app.AppCompatActivity;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;

/** 应用内浏览器登录：加载服务商登录页，读取用户登录后该站点域下的 Cookie。 */
public class WebLoginActivity extends AppCompatActivity {
    private WebView webView;
    // 额外的登录弹窗（OAuth 等）也在同一个 CookieManager 中共享登录态
    private final List<WebView> popups = new ArrayList<>();

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.parseColor("#17160F"));
        getWindow().setNavigationBarColor(Color.parseColor("#17160F"));
        if (getSupportActionBar() != null) getSupportActionBar().hide();

        final String url = getIntent().getStringExtra("url");
        final String title = getIntent().getStringExtra("title");
        if (url == null || url.isEmpty()) {
            setResult(RESULT_CANCELED);
            finish();
            return;
        }

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#17160F"));
        root.setLayoutParams(new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(12), dp(8), dp(12), dp(8));
        bar.setBackgroundColor(Color.parseColor("#17160F"));

        TextView titleView = new TextView(this);
        titleView.setText(TextUtils.isEmpty(title) ? "登录" : title);
        titleView.setTextColor(Color.parseColor("#F4F1EA"));
        titleView.setTextSize(15f);
        titleView.setSingleLine(true);
        titleView.setEllipsize(TextUtils.TruncateAt.END);
        titleView.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        bar.addView(titleView);

        Button done = new Button(this);
        done.setText("完成登录");
        done.setAllCaps(false);
        done.setTextColor(Color.parseColor("#17160F"));
        done.setTextSize(13f);
        done.setBackgroundColor(Color.parseColor("#C7F24E"));
        done.setPadding(dp(14), dp(4), dp(14), dp(4));
        done.setOnClickListener(v -> finishWithCookies());
        bar.addView(done);
        root.addView(bar);

        ProgressBar progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);
        progress.setProgressTintList(android.content.res.ColorStateList.valueOf(Color.parseColor("#C7F24E")));
        progress.setBackgroundColor(Color.parseColor("#17160F"));
        progress.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3)));
        root.addView(progress);

        webView = new WebView(this);
        webView.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setSupportMultipleWindows(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        String ua = s.getUserAgentString();
        if (ua != null) s.setUserAgentString(ua.replace("; wv", ""));
        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(webView, true);

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progress.setProgress(newProgress);
                progress.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
            }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String u = request.getUrl() == null ? "" : request.getUrl().toString();
                return !(u.startsWith("https://") || u.startsWith("http://"));
            }
        });
        root.addView(webView);
        setContentView(root);
        webView.loadUrl(url);
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private void finishWithCookies() {
        CookieManager cm = CookieManager.getInstance();
        cm.flush();
        Map<String, String> jar = new LinkedHashMap<>();
        String rawDomains = getIntent().getStringExtra("domains");
        try {
            JSONArray arr = new JSONArray(rawDomains == null ? "[]" : rawDomains);
            for (int i = 0; i < arr.length(); i++) {
                String domain = arr.optString(i, "").trim().toLowerCase();
                if (domain.isEmpty()) continue;
                String header = cm.getCookie("https://" + domain + "/");
                if (header == null || header.isEmpty()) continue;
                for (String part : header.split(";")) {
                    String p = part.trim();
                    int idx = p.indexOf('=');
                    if (idx <= 0) continue;
                    String name = p.substring(0, idx).trim();
                    String value = p.substring(idx + 1);
                    if (name.isEmpty() || name.contains(" ") || value.contains("\n") || value.contains("\r")) continue;
                    jar.put(name, value);
                }
            }
        } catch (Exception ignored) { }
        if (jar.isEmpty()) {
            Toast.makeText(this, "还没有检测到登录 Cookie，请先完成登录", Toast.LENGTH_LONG).show();
            return;
        }
        String providerId = getIntent().getStringExtra("providerId");
        if (providerId == null) providerId = "";
        if ("mimo".equals(providerId) && (!jar.containsKey("userId") || !jar.containsKey("serviceToken"))) {
            Toast.makeText(this, "Cookie 中缺少 userId 或 serviceToken，请完成登录后再试", Toast.LENGTH_LONG).show();
            return;
        }
        if ("tokenrhythm".equals(providerId) && !jar.containsKey("tr_session")) {
            Toast.makeText(this, "Cookie 中缺少 tr_session，请完成登录后再试", Toast.LENGTH_LONG).show();
            return;
        }
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> e : jar.entrySet()) {
            if (sb.length() > 0) sb.append("; ");
            sb.append(e.getKey()).append('=').append(e.getValue());
        }
        Intent data = new Intent();
        data.putExtra("cookie", sb.toString());
        setResult(RESULT_OK, data);
        finish();
    }

    @Override
    public void onBackPressed() {
        setResult(RESULT_CANCELED);
        super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        for (WebView w : popups) {
            if (w != null) {
                w.destroy();
            }
        }
        popups.clear();
        if (webView != null) {
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
