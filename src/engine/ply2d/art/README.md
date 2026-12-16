# Pixel art atlases

Both PNGs are original procedural artwork baked into 512 × 256 RGBA images. Each has eight columns and four rows of 64 × 64 cells. Vite emits the images with the game. Only pixel mode loads them.

- `foliage.png` pairs each canopy in the left half with a ground shadow four columns to the right. Species indices start at the bottom left. Use nearest filtering.
- `minerals.png` has gold in the top two rows and gems in the bottom two. Indices start at the top left. Store straight alpha in the PNG. The texture loader premultiplies the colors for filtering.

The grass field and impact effects are generated at runtime. Vehicle sprites use the player's imported voxel and palette data.
