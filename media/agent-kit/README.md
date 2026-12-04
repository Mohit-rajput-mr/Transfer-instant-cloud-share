# Agent kit — hand this to a new video agent
`orbi-film-agent-kit.zip` (≈34 MB, not in git: rebuild it with the steps below) = PROMPT.md + START_HERE.md + rules/ (the 3 media
rule files) + media/kit (without models/ph, plus Rocketbox male, worker, VRM sample) + tools/ + examples (stitches, chocolate, engine-usa sources, no wav).
Rebuild: copy those into `orbi-film-agent-kit/`, `zip -qr orbi-film-agent-kit.zip orbi-film-agent-kit`. Tested: unzip → `ln -sfn ../../kit kit` → stills render.
