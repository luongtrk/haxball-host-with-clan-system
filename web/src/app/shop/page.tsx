import { EffectsIndex } from "@/components/EffectsIndex";
import { CORE8_RULES, STAR_REWARD_RULES } from "@/lib/game-data";

export default function ShopPage() {
  return (
    <>
      <section className="page-header">
        <div className="container page-header__inner">
          <h1>Hiệu ứng bàn thắng &amp; quy tắc Sao</h1>
          <p className="lead">
            4 hiệu ứng tân thủ (5★–35★) và 30 hiệu ứng chính mở từ 50★ đến 500★. Bấm Copy để dán thẳng vào chat phòng.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <EffectsIndex />
        </div>
      </section>

      <section className="section section--paper2">
        <div className="container" style={{ display: "flex", flexDirection: "column", gap: "var(--space-2xl)" }}>
          <div>
            <div className="section__head">
              <h2>Điểm phong độ Core 8 (thang 3.0–10.0)</h2>
            </div>
            <div className="rows-list">
              {CORE8_RULES.map((item) => (
                <div key={item.label} className="row-item">
                  <span className="row-item__title">{item.label}</span>
                  <span className="mono">{item.value}</span>
                  <span className="muted">{item.note}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="section__head">
              <h2>Cộng &amp; trừ Sao sau mỗi trận</h2>
            </div>
            <div className="rows-list">
              {STAR_REWARD_RULES.map((tier) => (
                <div key={tier.condition} className="row-item">
                  <span className="row-item__title">{tier.condition}</span>
                  <span>{tier.note}</span>
                  <span className="num" style={{ fontWeight: 600 }}>{tier.stars}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
