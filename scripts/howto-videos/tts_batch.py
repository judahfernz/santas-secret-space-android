import sys, json, re, os, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro("/home/claude/vid/models/kokoro-v1.0.onnx", "/home/claude/vid/models/voices-v1.0.bin")
jobs = json.load(open(sys.argv[1])); out = {}
for j in jobs:
    if not os.path.exists(j["out"]):
        text = re.sub(r"\*\*", "", j["text"]).replace("’", "'")
        a, sr = k.create(text, voice=j["voice"], speed=j.get("speed", 1.0), lang="en-us")
        sf.write(j["out"], a, sr)
    d = sf.info(j["out"]); out[j["out"]] = d.frames / d.samplerate
json.dump(out, open(sys.argv[2], "w"))
