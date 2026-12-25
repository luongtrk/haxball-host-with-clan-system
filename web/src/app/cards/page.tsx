import { CardsExplorer } from "@/components/CardsExplorer";
import { CARD_ATTRIBUTES, CARD_RARITIES } from "@/lib/game-data";
import { fetchPlayersByQuery, isSupabaseConfigured } from "@/lib/supabase";

export const revalidate = 30;

export default async function CardsPage() {
  const players = await fetchPlayersByQuery("", 100);

  return (
    <>
      <CardsExplorer players={players} isSupabaseConfigured={isSupabaseConfigured} />

      <section className="section section--paper2">
        <div className="container">
          <div className="section__head section__head--split">
            <h2>6 chỉ số và 7 bậc Rank Card</h2>
            <p className="lead">
              Chỉ số tính từ dữ liệu 5v5 thực tế, có ngưỡng trận tối thiểu tránh nhảy ảo OVR.
            </p>
          </div>
          <div className="rows-list">
            {CARD_ATTRIBUTES.map((attr) => (
              <div key={attr.code} className="row-item">
                <span className="row-item__title">{attr.code}</span>
                <span>{attr.label}</span>
                <span className="muted">{attr.source}</span>
              </div>
            ))}
          </div>

          <div className="rows-list" style={{ marginTop: "var(--space-2xl)" }}>
            {CARD_RARITIES.map((rarity) => (
              <div key={rarity.tier} className="row-item">
                <span className="row-item__title">{rarity.label}</span>
                <span>{rarity.tier}</span>
                <span className="num">{rarity.range}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
