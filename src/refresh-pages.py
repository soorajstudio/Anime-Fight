"""Build a keyless snapshot of the channel's public Videos tab."""
import json
from pathlib import Path
import re
import subprocess

handle = "@aianimefight333"
page = subprocess.check_output([
    "curl", "-fsSL", "--max-time", "30", "--retry", "2",
    f"https://www.youtube.com/{handle}/videos?hl=en",
]).decode()
data, _ = json.JSONDecoder().raw_decode(page.split("var ytInitialData = ", 1)[1])
if data["metadata"]["channelMetadataRenderer"]["externalId"] != "UCh6Ce0Q9XgIkwXf9LFHZ9_A":
    raise ValueError("Unexpected channel")

tabs = data["contents"]["twoColumnBrowseResultsRenderer"]["tabs"]
grid = next(t["tabRenderer"]["content"]["richGridRenderer"] for t in tabs
            if t.get("tabRenderer", {}).get("selected"))
videos = []
for item in grid["contents"]:
    card = item.get("richItemRenderer", {}).get("content", {}).get("lockupViewModel", {})
    video_id = card.get("contentId", "")
    if not re.fullmatch(r"[\w-]{11}", video_id, re.ASCII):
        continue
    info = card["metadata"]["lockupMetadataViewModel"]
    rows = info["metadata"]["contentMetadataViewModel"]["metadataRows"]
    label = rows[0]["metadataParts"][0].get("accessibilityLabel", "")
    count = re.fullmatch(r"([\d,]+) views?", label)
    videos.append(dict(id=video_id, title=info["title"]["content"],
                       views=int(count[1].replace(",", "")) if count else None,
                       thumbnail=f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"))
if not videos:
    raise ValueError("No uploads found")
videos.sort(key=lambda video: video["views"] or 0, reverse=True)
output = Path(__file__).resolve().parents[1] / "public" / "videos.json"
output.write_text(json.dumps(dict(handle=handle, videos=videos), indent=2) + "\n", encoding="utf8")
print(f"Listed {len(videos)} uploads")
