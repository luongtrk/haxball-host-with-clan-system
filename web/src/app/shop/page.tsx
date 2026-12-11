import { EffectsIndex } from "@/components/EffectsIndex";
import { RATING_STAR_TIERS } from "@/lib/game-data";

export default function ShopPage() {
  return (
    <>
      <section className="page-header">
        <div className="container page-header__inner">
          <h1>Cửa hàng hiệu ứng Sao</h1>
          <p className="lead">
            Mười lăm hiệu ứng bàn thắng mua bằng Sao phong độ.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <EffectsIndex />
        </div>
      </section>

      <section className="section section--paper2">
        <div className="container">
          <div className="section__head">
            <h2>Cách quy đổi Điểm Phong Độ sang Sao</h2>
          </div>
          <div className="rows-list">
            {RATING_STAR_TIERS.map((tier) => (
              <div key={tier.ratingRange} className="row-item">
                <span className="row-item__title mono">{tier.ratingRange}</span>
                <span>{tier.label}</span>
                <span className="num" style={{ fontWeight: 600 }}>{`+${tier.stars}★`}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
