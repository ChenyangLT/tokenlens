package com.tokenlens.app;

import android.app.Activity;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;

@CapacitorPlugin(name = "WebLogin")
public class WebLoginPlugin extends Plugin {
    @PluginMethod
    public void login(PluginCall call) {
        String url = call.getString("url");
        JSONArray domains = call.getArray("domains");
        if (url == null || url.isEmpty() || domains == null || domains.length() == 0) {
            call.reject("缺少登录地址或需要读取的域名");
            return;
        }
        Intent intent = new Intent(getContext(), WebLoginActivity.class);
        intent.putExtra("url", url);
        intent.putExtra("title", call.getString("title", "登录"));
        intent.putExtra("domains", domains.toString());
        intent.putExtra("providerId", call.getString("providerId", ""));
        startActivityForResult(call, intent, "loginResult");
    }

    @ActivityCallback
    private void loginResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() == Activity.RESULT_OK && data != null) {
            String cookie = data.getStringExtra("cookie");
            JSObject ret = new JSObject();
            ret.put("status", "success");
            ret.put("cookie", cookie == null ? "" : cookie);
            call.resolve(ret);
        } else {
            JSObject ret = new JSObject();
            ret.put("status", "cancelled");
            call.resolve(ret);
        }
    }
}
