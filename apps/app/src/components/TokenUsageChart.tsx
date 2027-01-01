import React from "react";
import { formatNumber, type TokenPlanDailyPoint } from "@tokenlens/core";

/** 近 7 天模型用量：堆叠柱状图 + 悬浮明细 + 按日表格（Token Plan 详情与花费节奏共用） */
export function TokenUsageChart({ daily }: { daily: TokenPlanDailyPoint[] }) {
  const maxDaily = Math.max(1, ...daily.map((d) => d.total ?? 0));
  if (!daily.length) return <p className="tp-empty">暂无模型用量数据（可能接口暂未返回或该时间段没有调用）。</p>;
  return (
    <>
      <div className="tp-chart-legend">
        <span><i className="tp-dot tp-dot-in" /> 输入 Tokens</span>
        <span><i className="tp-dot tp-dot-out" /> 输出 Tokens</span>
        <span><i className="tp-dot tp-dot-img" /> 图片 Tokens</span>
        <span><i className="tp-dot tp-dot-other" /> 其他</span>
      </div>
      <div className="tp-chart" role="img" aria-label="模型用量按日柱状图">
        {daily.map((d) => {
          const total = d.total ?? 0;
          const input = d.input ?? 0;
          const output = d.output ?? 0;
          const image = d.image ?? 0;
          const other = Math.max(0, total - input - output - image);
          const h = total > 0 ? Math.max(3, (total / maxDaily) * 100) : 0;
          const pctOf = (v: number) => total > 0 ? `${(v / total) * 100}%` : "0%";
          return (
            <div key={d.date} className="tp-col" tabIndex={0}>
              <div className="tp-col-area">
                <div className="tp-col-bar" style={{ height: `${h}%` }}>
                  {other > 0 && <i className="tp-seg tp-seg-other" style={{ height: pctOf(other) }} />}
                  {image > 0 && <i className="tp-seg tp-seg-img" style={{ height: pctOf(image) }} />}
                  {output > 0 && <i className="tp-seg tp-seg-out" style={{ height: pctOf(output) }} />}
                  {input > 0 && <i className="tp-seg tp-seg-in" style={{ height: pctOf(input) }} />}
                </div>
                <div className="tp-tip" role="tooltip">
                  <strong>{d.date}</strong>
                  <span><em>总计</em><b>{total.toLocaleString("zh-CN")}</b></span>
                  <span><em>输入</em><b>{input.toLocaleString("zh-CN")}</b></span>
                  <span><em>输出</em><b>{output.toLocaleString("zh-CN")}</b></span>
                  <span><em>图片</em><b>{image.toLocaleString("zh-CN")}</b></span>
                  <span><em>缓存</em><b>{(d.cached ?? 0).toLocaleString("zh-CN")}</b></span>
                </div>
              </div>
              <span className="tp-col-label">{d.date.slice(5)}</span>
              <span className="tp-col-total">{formatNumber(total)}</span>
            </div>
          );
        })}
      </div>
      <div className="tp-table-wrap">
        <table className="tp-table">
          <thead><tr><th>日期</th><th>总计</th><th>输入</th><th>输出</th><th>图片</th><th>缓存</th></tr></thead>
          <tbody>
            {daily.map((d) => (
              <tr key={d.date}>
                <td>{d.date}</td>
                <td><strong>{formatNumber(d.total ?? 0)}</strong></td>
                <td>{formatNumber(d.input ?? 0)}</td>
                <td>{formatNumber(d.output ?? 0)}</td>
                <td>{formatNumber(d.image ?? 0)}</td>
                <td>{formatNumber(d.cached ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
