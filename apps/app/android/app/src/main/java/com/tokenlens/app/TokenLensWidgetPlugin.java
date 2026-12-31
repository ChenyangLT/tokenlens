package com.tokenlens.app;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * JS 桥接：把余额与账户行载荷交给原生桌面小组件。
 * JS 侧封装见 apps/app/src/mobileWidget.ts。
 */
@CapacitorPlugin(name = "TokenLensWidget")
public class TokenLensWidgetPlugin extends Plugin {

    /**
     * update({ payload })，payload 为 MobileWidgetPayload 对象（也兼容 JSON 字符串）。
     * 保存到 SharedPreferences 后立即刷新所有已添加的小组件。
     */
    @PluginMethod
    public void update(PluginCall call) {
        JSObject data = call.getData();
        Object raw = data != null ? data.opt("payload") : null;
        String json;
        if (raw instanceof JSONObject) {
            json = raw.toString();
        } else if (raw instanceof String) {
            json = ((String) raw).trim();
        } else {
            call.reject("缺少小组件数据 payload");
            return;
        }
        if (json.isEmpty()) {
            call.reject("小组件数据 payload 不能为空");
            return;
        }
        try {
            new JSONObject(json);
        } catch (JSONException e) {
            call.reject("小组件数据 payload 不是有效的 JSON", e);
            return;
        }

        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(
            TokenLensWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        prefs.edit().putString(TokenLensWidgetProvider.KEY_PAYLOAD, json).apply();

        int updated = TokenLensWidgetProvider.updateAllWidgets(context);
        JSObject result = new JSObject();
        result.put("success", true);
        result.put("updated", updated);
        call.resolve(result);
    }

    /** refresh()：用已保存的载荷重新渲染所有小组件。 */
    @PluginMethod
    public void refresh(PluginCall call) {
        int updated = TokenLensWidgetProvider.updateAllWidgets(getContext());
        JSObject result = new JSObject();
        result.put("success", true);
        result.put("updated", updated);
        call.resolve(result);
    }

    /**
     * requestPinWidget()：Android 8.0+ 请求把小组件固定到桌面（会弹出系统确认）。
     * 返回 { requested, supported }；不支持的机型 requested=false。
     */
    @PluginMethod
    public void requestPinWidget(PluginCall call) {
        JSObject result = new JSObject();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            result.put("requested", false);
            result.put("supported", false);
            call.resolve(result);
            return;
        }
        Context context = getContext();
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        boolean supported = manager.isRequestPinAppWidgetSupported();
        boolean requested = false;
        if (supported) {
            ComponentName component = new ComponentName(context, TokenLensWidgetProvider.class);
            requested = manager.requestPinAppWidget(component, null, null);
        }
        result.put("requested", requested);
        result.put("supported", supported);
        call.resolve(result);
    }
}

