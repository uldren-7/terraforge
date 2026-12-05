import statistics from "./okutama-statistics.json";
const images = Object.fromEntries(["before_rgb","after_rgb","before_ndvi","after_ndvi","ndvi_change"].map(name => [name, name + ".png"]));
const formatNumber = (value, decimals = 2) => Number(value).toFixed(decimals);
export default function Preview() {
 return <details className="panel"><summary>Explore the Okutama Forest imagery preview</summary>
 <p>{statistics.location} · {statistics.data_source} · Tile {statistics.tile}</p>
 <p className="warning-box">Archive preview only. Cloud masking failed for this image pair. These historical summaries are independent of your build and cannot establish farmland inspection alerts.</p>
            <section className="panel">
              <div className="section-heading">
                <div>
                  <p className="section-label">SATELLITE IMAGERY</p>
                  <h2>Before and after comparison</h2>
                </div>

                <span className="date-range">
                  {statistics.before_date} → {statistics.after_date}
                </span>
              </div>

              <div className="image-grid">
                <article className="image-card">
                  <div className="card-header">
                    <div>
                      <span>TRUE COLOR</span>
                      <h3>Before</h3>
                    </div>
                    <time>{statistics.before_date}</time>
                  </div>

                  <img
                    src={`/okutama/${images.before_rgb}`}
                    alt="Sentinel-2 before satellite view"
                  />
                </article>

                <article className="image-card">
                  <div className="card-header">
                    <div>
                      <span>TRUE COLOR</span>
                      <h3>After</h3>
                    </div>
                    <time>{statistics.after_date}</time>
                  </div>

                  <img
                    src={`/okutama/${images.after_rgb}`}
                    alt="Sentinel-2 after satellite view"
                  />
                </article>
              </div>
            </section>

            <section className="panel">
              <div className="section-heading">
                <div>
                  <p className="section-label">VEGETATION INDEX</p>
                  <h2>Calculated NDVI comparison</h2>
                </div>

                <code>(B08 - B04) / (B08 + B04)</code>
              </div>

              <div className="image-grid">
                <article className="image-card">
                  <div className="card-header">
                    <div>
                      <span>NDVI MAP</span>
                      <h3>Before NDVI</h3>
                    </div>

                    <strong>
                      {formatNumber(statistics.mean_ndvi_before, 4)}
                    </strong>
                  </div>

                  <img
                    src={`/okutama/${images.before_ndvi}`}
                    alt="Calculated before NDVI map"
                  />
                </article>

                <article className="image-card">
                  <div className="card-header">
                    <div>
                      <span>NDVI MAP</span>
                      <h3>After NDVI</h3>
                    </div>

                    <strong>
                      {formatNumber(statistics.mean_ndvi_after, 4)}
                    </strong>
                  </div>

                  <img
                    src={`/okutama/${images.after_ndvi}`}
                    alt="Calculated after NDVI map"
                  />
                </article>
              </div>
            </section>

            <section className="panel">
              <div className="section-heading">
                <div>
                  <p className="section-label">CALCULATED RESULTS</p>
                  <h2>Vegetation-change indicators</h2>
                </div>
              </div>

              <div className="metrics-grid">
                <article className="metric-card">
                  <span>Mean NDVI before</span>
                  <strong>
                    {formatNumber(statistics.mean_ndvi_before, 4)}
                  </strong>
                </article>

                <article className="metric-card">
                  <span>Mean NDVI after</span>
                  <strong>
                    {formatNumber(statistics.mean_ndvi_after, 4)}
                  </strong>
                </article>

                <article className="metric-card">
                  <span>Mean NDVI change</span>
                  <strong>
                    {statistics.mean_ndvi_change > 0 ? "+" : ""}
                    {formatNumber(statistics.mean_ndvi_change, 4)}
                  </strong>
                </article>

                <article className="metric-card">
                  <span>Decline area</span>
                  <strong>
                    {formatNumber(statistics.decline_area_hectares)} ha
                  </strong>
                </article>

                <article className="metric-card">
                  <span>Decline pixels</span>
                  <strong>
                    {formatNumber(statistics.decline_percentage)}%
                  </strong>
                </article>

                <article className="metric-card">
                  <span>Valid comparison data</span>
                  <strong>
                    {formatNumber(statistics.valid_pixel_percentage)}%
                  </strong>
                </article>
              </div>
            </section>

            <section className="panel change-layout">
              <div className="change-image">
                <div className="card-header">
                  <div>
                    <span>CHANGE DETECTION</span>
                    <h2>NDVI difference map</h2>
                  </div>
                </div>

                <img
                  src={`/okutama/${images.ndvi_change}`}
                  alt="Calculated NDVI difference map"
                />
              </div>

              <div className="legend">
                <div>
                  <span className="legend-color decline"></span>
                  <p>
                    <strong>Vegetation decline</strong>
                    NDVI change below -0.10
                  </p>
                </div>

                <div>
                  <span className="legend-color stable"></span>
                  <p>
                    <strong>Stable vegetation</strong>
                    Between -0.10 and +0.10
                  </p>
                </div>

                <div>
                  <span className="legend-color increase"></span>
                  <p>
                    <strong>Vegetation increase</strong>
                    NDVI change above +0.10
                  </p>
                </div>
              </div>
            </section>

 </details>;
}
