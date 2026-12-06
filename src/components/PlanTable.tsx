import { fill, site } from "@/content/site";
import { FRAMES } from "@/lib/frames";
import { LAYOUTS } from "@/lib/layouts";
import { FREE_ALBUM_STRIPS, PRO_PRICE } from "@/lib/pricing";

const values = {
  freeLayouts: LAYOUTS.filter((l) => !l.pro).length,
  freeFrames: FRAMES.filter((f) => !f.pro).length,
  allLayouts: LAYOUTS.length,
  allFrames: FRAMES.length,
  price: PRO_PRICE,
  albumStrips: FREE_ALBUM_STRIPS,
};

/** Free vs Pro feature table. Rows are edited in src/content/site.ts. */
export function PlanTable() {
  const p = site.home.pricing;
  return (
    <table className="plan-table">
      <caption className="visually-hidden">{p.tableTitle}</caption>
      <thead>
        <tr>
          <th scope="col">{p.tableTitle}</th>
          <th scope="col">Free</th>
          <th scope="col">Pro</th>
        </tr>
      </thead>
      <tbody>
        {p.rows.map((r) => (
          <tr key={r.feature}>
            <th scope="row" style={{ fontWeight: 600 }}>
              {r.feature}
            </th>
            <td>{fill(r.free, values)}</td>
            <td className="pro-col">{fill(r.pro, values)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
