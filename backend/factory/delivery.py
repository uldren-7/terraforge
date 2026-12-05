"""Package a portable generated dashboard and the evidence behind it."""

from html import escape
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

from backend.analysis import analyze
from backend.factory.generator import read_json, write_json


def observation_panel(obs, file, features):
    content = []
    if "image_comparison" in features:
        src = file.name if file.is_file() else obs["image_url"]
        content.append(f'<img src="{escape(src, quote=True)}" alt="Satellite observation">')
    if "regional_weather" in features:
        w = obs.get("weather")
        if w:
            content.append(
                f"<p>Regional mean temperature {w['mean_temperature_c']} °C · "
                f"7-day precipitation {w['precipitation_7d_mm']} mm "
                f'<a href="{escape(w["source_url"], quote=True)}">Open-Meteo</a></p>'
            )
        else:
            content.append("<p>Regional weather unavailable for this date.</p>")
    return (
        f"<article><h3>{obs['acquired_on']}</h3>{''.join(content)}"
        f'<a href="{escape(obs["provenance_url"], quote=True)}">Satellite source</a></article>'
    )


def change_map(cells):
    west = min(c["longitude"] for c in cells)
    north = max(c["latitude"] for c in cells)
    width = max(c["longitude"] for c in cells) - west
    height = north - min(c["latitude"] for c in cells)
    points = []
    for c in cells:
        x = 5 + 490 * (c["longitude"] - west) / (width or 1)
        y = 5 + 490 * (north - c["latitude"]) / (height or 1)
        color = "#e57c56" if c["inspection_alert"] else "#51885a"
        if c["inspection_alert"] is None:
            color = "#c4c9c6"
        points.append(
            f'<circle cx="{x:.1f}" cy="{y:.1f}" r="4" fill="{color}">'
            f"<title>{escape(c['id'])} · ΔNDVI {c['delta_ndvi']}</title></circle>"
        )
    return (
        "<h2>Change map</h2><p>Orange · inspection alert　Green · below threshold　Gray · masked</p>"
        '<svg viewBox="0 0 500 500" aria-label="Monitoring zone map, north up">'
        + "".join(points)
        + "</svg>"
    )


def package(directory):
    config = read_json(directory / "app_config.json")
    analysis = analyze(directory, config, directory / "observations.json")
    source = read_json(directory / "sources.json")
    analysis["site"] = {
        "latitude": source["center_latitude"],
        "longitude": source["center_longitude"],
        "provider": source["provider"],
    }
    write_json(directory / "analysis.json", analysis)
    features = config["features"]
    name = escape(config["app_name"])
    sections = [
        f"<h1>{name}</h1><p>{escape(config['region'])} · {analysis['earlier']['acquired_on']}"
        f" to {analysis['later']['acquired_on']}</p>",
        f"<p><b>{analysis['alert_count']}</b> inspection flags across "
        f"{analysis['valid_cell_count']} valid paired locations. "
        f"Alert at an NDVI decline of {config['decline_threshold']} or more.</p>",
    ]
    if analysis["illustrative"]:
        sections.insert(0, "<p>Illustrative dataset</p>")
    sections.append(
        f"<p>Site center {source['center_latitude']:.5f}, {source['center_longitude']:.5f}</p>"
    )
    if config.get("audience"):
        sections.append(f'<p>Prepared for {escape(config["audience"])}</p>')
    panels = {}
    if "change_map" in features:
        panels["change_map"] = change_map(analysis["cells"])
    if "image_comparison" in features or "regional_weather" in features:
        cards = [
            observation_panel(analysis[key], directory / f"{key}.png", features)
            for key in ("earlier", "later")
        ]
        panels["image_comparison"] = "<h2>Observations</h2><section>" + "".join(cards) + "</section>"
    if "inspection_alerts" in features:
        ordered = sorted(
            analysis["cells"], key=lambda c: (c["delta_ndvi"] is None, c["delta_ndvi"] or 0)
        )
        rows = []
        for c in ordered:
            delta = c["delta_ndvi"]
            value = "—" if delta is None else f"{delta:+.3f}"
            status = (
                "Masked" if delta is None else "Inspect" if c["inspection_alert"] else "Below threshold"
            )
            rows.append(
                f'<tr data-alert="{int(c["inspection_alert"] is True)}"><td>{escape(c["id"])}</td><td>{value}</td><td>{status}</td>'
                f"<td>{c['latitude']:.5f}, {c['longitude']:.5f}</td></tr>"
            )
        panels["inspection_alerts"] = (
            '<h2>Inspection priority</h2><label><input type="checkbox" id="flagged"> Show flagged zones only</label><table><tr><th>Zone</th><th>ΔNDVI</th>'
            "<th>Status</th><th>Coordinates</th></tr>" + "".join(rows) + "</table>"
        )
    order = dict.fromkeys("image_comparison" if f == "regional_weather" else f for f in features)
    sections.extend(panels[f] for f in order)
    template = (Path(__file__).resolve().parents[1] / "templates/dashboard.html").read_text()
    page = template.replace("{{title}}", name).replace("{{content}}", "".join(sections))
    with ZipFile(directory / "application.zip", "w", compression=ZIP_DEFLATED) as archive:
        archive.writestr("index.html", page)
        for file in sorted(directory.iterdir()):
            if file.suffix in {".py", ".png", ".json"} and file.name != "status.json":
                if file.name in {"observations.json", "analysis.json", "sources.json"}:
                    document = read_json(file)
                    for key in ("earlier", "later"):
                        if (directory / f"{key}.png").is_file():
                            document[key]["image_url"] = f"{key}.png"
                    archive.writestr(file.name, json.dumps(document, allow_nan=False))
                else:
                    archive.write(file, file.name)
