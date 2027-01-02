import React, { useMemo, useState } from "react";
import { countdown, formatDate, formatMoney, monthlySubscriptionCny, subscriptionList } from "@tokenlens/core";
import { CalendarClock, CalendarDays, CreditCard, Edit3, Eye, MoreHorizontal, Plus, ReceiptText, Repeat, TrendingUp, Wallet } from "lucide-react";
import { useApp } from "../store";
import { ActionMenu, EmptyState, PageHead, ProviderMark, SectionHead, Tag, useNow } from "../components/ui";

export default function Subscriptions() {
  const { data, openAdd, openDetail, setTab } = useApp();
  const now = useNow(30000);
  const [view, setView] = useState<"list" | "timeline">("list");
  const connections = data?.connections ?? [];
  const settings = data?.settings;
  if (!settings) return null;
  const hide = settings.hideAmounts;
  const subs = useMemo(() => subscriptionList(connections, settings), [connections, settings]);
  const monthly = subs.reduce((a, s) => a + s.monthlyCny, 0);
  const yearly = monthly * 12;
  const cny = (n: number) => formatMoney(n, "CNY", { hide });

  const upcoming = useMemo(() => {
    return subs.filter((s) => s.renewAt).map((s) => {
      const t = new Date(s.renewAt!).getTime();
      const days = Math.ceil((t - now.getTime()) / 86400000);
      return { ...s, days, nextDate: new Date(t) };
    }).sort((a, b) => a.nextDate.getTime() - b.nextDate.getTime());
  }, [subs, now]);
  const next7 = upcoming.filter((u) => u.days >= 0 && u.days <= 7);
  const next30Cost = upcoming.filter((u) => u.days >= 0 && u.days <= 30).reduce((a, u) => a + (u.cycle === "yearly" ? u.monthlyCny * 12 : u.monthlyCny), 0);
  const overdue = upcoming.filter((u) => u.days < 0);

  const calendar = useMemo(() => {
    const byDay = new Map<number, typeof upcoming>();
    for (const u of upcoming) {
      if (u.days < 0 || u.days > 30) continue;
      const arr = byDay.get(u.days) ?? [];
      arr.push(u);
      byDay.set(u.days, arr);
    }
    return [...byDay.entries()].sort((a, b) => a[0] - b[0]);
  }, [upcoming]);

  return (
    <div className="page subs-page">
      <PageHead
        eyebrow="订阅"
        title="订阅账单"
        desc="已记录的 AI 订阅与续费日期"
        actions={
          <ActionMenu
            label="添加 / 管理"
            icon={<Plus size={16} />}
            variant="primary"
            items={[
              { label: "添加订阅", hint: "选择服务商", onClick: () => openAdd() },
              { label: "ChatGPT 订阅", onClick: () => openAdd({ providerId: "chatgpt" }) },
              { label: "Claude 订阅", onClick: () => openAdd({ providerId: "claude" }) },
              { label: "Cursor Pro", onClick: () => openAdd({ providerId: "cursor" }) },
              { label: "自定义订阅", onClick: () => openAdd({ providerId: "custom" }) },
              { label: "月度预算设置", icon: <Wallet size={15} />, onClick: () => setTab("settings") },
            ]}
          />
        }
      />

      {subs.length === 0 ? (
        <div className="card enter">
          <EmptyState
            icon={<CreditCard size={28} />}
            title="还没有记录任何订阅"
            body="ChatGPT Plus、Claude Max、Cursor Pro、Gemini AI Pro……这些固定月费都可以记下来，统一看每月总成本和续费提醒。"
            action={
              <ActionMenu
                label="添加订阅"
                icon={<Plus size={16} />}
                variant="primary"
                align="left"
                items={[
                  { label: "ChatGPT 订阅", onClick: () => openAdd({ providerId: "chatgpt" }) },
                  { label: "Claude 订阅", onClick: () => openAdd({ providerId: "claude" }) },
                  { label: "Cursor Pro", onClick: () => openAdd({ providerId: "cursor" }) },
                  { label: "自定义订阅", onClick: () => openAdd({ providerId: "custom" }) },
                  { label: "浏览全部服务商", onClick: () => openAdd() },
                ]}
              />
            }
          />
        </div>
      ) : (
        <>
          <div className="sub-summary enter-stagger">
            <div className="sub-hero-card card">
              <span className="eyebrow">每月固定支出</span>
              <strong className="sub-hero-num">{cny(monthly)}</strong>
              <div className="sub-hero-meta">
                <span><em>{subs.length}</em> 个订阅</span>
                <span><em>{cny(yearly)}</em> / 年</span>
                <span><em>{cny(monthly / 30.4)}</em> / 天</span>
              </div>
            </div>
            <div className="card sub-mini-card">
              <div className="sm-icon"><CalendarClock size={19} /></div>
              <span>7 天内续费</span>
              <strong>{next7.length ? next7.length + " 笔" : "无"}</strong>
              <small>{next7.length ? `合计 ${cny(next7.reduce((a, u) => a + (u.cycle === "yearly" ? u.monthlyCny * 12 : u.monthlyCny), 0))}` : "近期没有到期账单"}</small>
            </div>
            <div className="card sub-mini-card">
              <div className="sm-icon"><ReceiptText size={19} /></div>
              <span>未来 30 天支出</span>
              <strong>{cny(next30Cost)}</strong>
              <small>按续费日估算</small>
            </div>
            <div className="card sub-mini-card">
              <div className="sm-icon"><TrendingUp size={19} /></div>
              <span>最贵的一笔</span>
              <strong>{subs[0] ? cny(subs[0].monthlyCny) : "—"}</strong>
              <small>{subs[0] ? [subs[0].name, subs[0].planName].filter((v, i, a) => v && a.indexOf(v) === i).join(" · ") : ""}</small>
            </div>
          </div>

          {overdue.length > 0 && (
            <div className="notice notice-orange enter">
              <CalendarClock size={18} />
              <div><strong>{overdue.length} 个订阅的续费日已经过了</strong><span>{overdue.map((u) => `${u.name}（${formatDate(u.renewAt)}）`).join("、")}，如果已续费，记得更新续费日。</span></div>
            </div>
          )}

          <div className="subs-view-bar enter">
            <ActionMenu
              label={view === "list" ? "订阅列表" : "续费日历"}
              icon={view === "list" ? <CreditCard size={15} /> : <CalendarDays size={15} />}
              ariaLabel="切换订阅视图"
              items={[
                { label: "订阅列表", icon: <CreditCard size={15} />, active: view === "list", onClick: () => setView("list") },
                { label: "续费日历", icon: <CalendarDays size={15} />, active: view === "timeline", onClick: () => setView("timeline") },
              ]}
            />
            <span className="subs-view-hint">{view === "list" ? `${subs.length} 个订阅 · 点击卡片查看与管理` : "未来 31 天续费安排"}</span>
          </div>

          {view === "list" ? (
            <div className="sub-cards">
              {subs.map((s, i) => {
                const days = s.renewAt ? Math.ceil((new Date(s.renewAt).getTime() - now.getTime()) / 86400000) : null;
                return (
                  <article key={s.connection.id} className="card sub-card" style={{ animationDelay: `${i * 55}ms` }}>
                    <div className="sub-card-head">
                      <ProviderMark providerId={s.providerId} size={44} rounded={14} />
                      <div className="sub-card-title">
                        <strong>{s.name}</strong>
                        <span>{s.planName} {s.source === "manual" ? <Tag tone="neutral">手动</Tag> : <Tag tone="green">读取</Tag>}</span>
                      </div>
                      <div className="sub-card-price">
                        <strong>{cny(s.monthlyCny)}</strong>
                        <span>/ 月</span>
                      </div>
                    </div>
                    <div className="sub-card-grid">
                      <div><span>标价</span><strong>{s.price !== undefined ? formatMoney(s.price, s.currency, { hide }) : "—"}</strong><small>{s.cycle === "yearly" ? "按年付费 · 折合月费" : "按月付费"}</small></div>
                      <div><span>年化成本</span><strong>{s.cycle === "yearly" && s.price !== undefined ? formatMoney(s.price, s.currency, { hide }) : cny(s.monthlyCny * 12)}</strong><small>折算人民币</small></div>
                      <div><span>下次续费</span><strong className={days !== null && days < 0 ? "text-orange" : days !== null && days <= 3 ? "text-orange" : ""}>{s.renewAt ? formatDate(s.renewAt) : "未设置"}</strong><small>{s.renewAt ? (days !== null && days >= 0 ? `${countdown(s.renewAt, now)}` : "已过期，请更新") : "在编辑里填写续费日"}</small></div>
                    </div>
                    <div className="sub-card-foot">
                      <ActionMenu
                        small
                        label="管理"
                        icon={<MoreHorizontal size={15} />}
                        items={[
                          { label: "查看账户详情", icon: <Eye size={15} />, onClick: () => openDetail(s.connection.id) },
                          { label: "编辑续费信息", icon: <Edit3 size={15} />, onClick: () => openAdd({ connectionId: s.connection.id }) },
                        ]}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <section className="card enter">
              <SectionHead title="未来 31 天续费日历" desc="按剩余天数排列，提前安排余额" action={<Tag tone="neutral"><Repeat size={12} /> 每月循环</Tag>} />
              {calendar.length === 0 ? (
                <EmptyState icon={<CalendarDays size={26} />} title="未来 30 天没有需要续费的订阅" body="给订阅填上续费日，这里就会按日期提醒你；也可以去编辑已过期的订阅。" />
              ) : (
                <div className="renewal-list">
                  {calendar.map(([days, items]) => (
                    <div key={days} className={`renewal-group ${days <= 3 ? "urgent" : days <= 7 ? "soon" : ""}`}>
                      <div className="renewal-day">
                        <strong>{days === 0 ? "今天" : `${days} 天后`}</strong>
                        <span>{items[0] ? new Date(items[0].nextDate).toLocaleDateString("zh-CN", { month: "long", day: "numeric", weekday: "short" }) : ""}</span>
                      </div>
                      <div className="renewal-items">
                        {items.map((u) => (
                          <div key={u.connection.id} className="renewal-item">
                            <ProviderMark providerId={u.providerId} size={34} rounded={10} />
                            <div><strong>{u.name}</strong><span>{u.planName} · {u.cycle === "yearly" ? "年付" : "月付"}</span></div>
                            <em>{cny(u.cycle === "yearly" ? u.monthlyCny * 12 : u.monthlyCny)}</em>
                            <button className="icon-btn" aria-label="编辑订阅" onClick={() => openAdd({ connectionId: u.connection.id })}><Edit3 size={15} /></button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
