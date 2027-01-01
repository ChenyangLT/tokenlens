package com.tokenlens.app;

import android.webkit.WebView;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WebLoginPlugin.class);
        registerPlugin(TokenLensWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }

    /**
     * 返回键（包含全面屏手势返回）：先交给前端按「弹窗 → 详情 → 添加账户 → 非主页页面 → 主页」的顺序处理；
     * 只有前端明确返回 exit（在主页连续按两次）时才真正退出，避免一按返回键就把 App 关掉。
     */
    @Override
    public void onBackPressed() {
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        String script = "(function(){try{return window.__tokenlensHandleBack?String(window.__tokenlensHandleBack()):'exit';}catch(e){return 'exit';}})()";
        webView.evaluateJavascript(script, value -> {
            String result = value == null ? "" : value;
            if (result.contains("exit")) {
                finishAndRemoveTask();
            }
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        // 回到前台时用本机缓存重新渲染一次小组件，兼容部分桌面（如 OriginOS）在重新进入时未主动刷新。
        TokenLensWidgetProvider.updateAllWidgets(this);
    }
}
