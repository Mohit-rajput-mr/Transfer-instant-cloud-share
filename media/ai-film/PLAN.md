# Plan — "How does AI think?" (sequel to "How does sand think?"), 9:16, 30 fps, ~2:40. Own script (no reference).
Facts (checked): GPT-3 = 175 B weights, 96 layers, 12,288 numbers per token, 50,257 tokens, ~300 B training tokens (Brown et al. 2020);
every weight is used ≈ once per generated token (≈175 B multiply-adds). Token ids = GPT-2/3 tokenizer. Top AI chip (H100): 80 B
transistors, 16,896 FP32 cores (SXM5), HBM stacks beside the die; tensor cores do a small matrix multiply-accumulate per step.
Large models train on thousands of GPUs for weeks (e.g. Llama 3: 16k H100s). Phone neural engines: tens of trillions of ops/s.
"strawberry" = a well-known real failure of LLMs (counting letters), shown as an example of "sure but wrong".

| lines | picture |
|---|---|
| a1–a2 | generic phone, chat app: the question is typed, the answer streams in |
| a3–a4 | the letters turn into columns of numbers; x-ray dive into the phone's chip |
| t1 | the sentence as two glass slabs, a laser cuts them into 6 tokens with their real ids |
| t2 | each token unrolls a column of numbers (12,288 counter) |
| t3–t4 | a star-field "map of meaning": "sky" flies to its address; king–queen, cat–dog clusters linked |
| n1–n2 | 12 glass layers × 400 neurons, 5,000 connections, pulses flow; 175 B counter |
| n3 | one weight as a machined knurled dial: 0.82 × 1.37 = 1.12, then add |
| n4 | the whole network firing; 175 B multiply-adds for ONE word |
| at1–at2 | "I sat on the river bank": attention beams; bank→river 62 %; river ✓, coins ✗ |
| p1–p2 | bar chart of the next word (50,257 possible); pick → the answer grows word by word |
| p3 | back to the phone, answer typing |
| r1–r4 | wall of random dials ("NOBODY"); mountain of pages, "The cat sat on the moon ✗ / mat ✓"; red error wave runs back; noise → order, 300 B guesses |
| g1 | AI accelerator module: cold plate lifts off; die, 6 HBM stacks, interposer, VRMs, caps |
| g2 | CPU (8 big cores lighting in turn) vs AI chip (16,896 cores flash at once) |
| g3 | tensor core: 4×4 × 4×4 → 64 multiply-adds in one step |
| g4 | 80 B transistors; HBM stacks part to show 8 DRAM dies + vias |
| g5 | data hall: cold aisle of racks, blinking LEDs, cable trays |
| g6 | zoom into the phone die's neural engine — "trillions of operations / second" |
| w1–w2 | "How many r's in strawberry?" → "2" → red flag "Actually, there are 3." |
| e1, end | the grain of sand, its circuit glowing; end card |
