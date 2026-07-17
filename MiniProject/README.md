# UTM Campus Tour - Interactive 3D Experience (Three.js)

An interactive, browser-based 3D campus tour for Universiti Teknologi Malaysia (UTM) built using **Three.js**, **OrbitControls**, and **CSS2DRenderer**. 

The application is completely data-driven: the entire scene layout, lights, interactions, labels, and text descriptions are configured inside a single global configuration object (`sceneConfig` in `config.js`). This allows anyone to edit or add new 3D assets and features without modifying the core rendering engine (`app.js`).

---

## 🌟 Key Features

1. **Brand-Specific UI Theme**: Designed with a modern, glassmorphic HUD panel in UTM's corporate Maroon (`#800000`) and Gold (`#D4AF37`) color palette.
2. **Interactive 3D Objects**:
   - **UTM Entrance Arch**: A landmark group demonstrating recursive primitive scene parsing.
   - **Faculty of Engineering**: A multi-element primitive building block.
   - **Animated Main Door**: Rotates open/closed on click.
   - **Smart Solar Lamp Post**: Click to toggle between **Day Mode** (bright sunlight) and **Night Mode** (dark ambient light with glowing volumetric pointlights).
   - **Eco-Green Wind Turbine**: Continuous blade spinning to showcase clean campus energy.
   - **Bus Stop & Campus Benches**: Additional interactive points of interest.
3. **3D Floating Labels**: CSS2DRenderer overlays labels and markers directly over the objects in 3D space, which bounce, highlight on hover, and open panels on click.
4. **Blender Model Integration Ready**: Has built-in support for GLTF/GLB loader. Easily swap standard primitives for high-fidelity custom meshes exported from Blender.
5. **Completely Responsive**: Adapts automatically to window resizing, including specialized overlays for mobile portrait displays.

---

## 🚀 Running the Project Locally

Because the application loads ES modules and local files (e.g. custom GLTF models), modern browsers block these requests when opening files directly via the `file://` protocol due to CORS security policies. **You must run a local development server.**

### Option A: VS Code Live Server (e.g. Recommended)
1. Open the project folder in VS Code.
2. Install the extension **"Live Server"** by Ritwick Dey.
3. Click the **"Go Live"** button in the bottom right corner.

### Option B: Node.js (npx)
If you have Node.js installed, open your terminal in the project directory and run:
```bash
npx serve .
```

### Option C: Python
If you have Python installed, open your terminal in the project directory and run:

**Python 3.x:**
```bash
python -m http.server 8000
```
Then visit `http://localhost:8000` in your web browser.

---

## 🛠️ How to Add Your Custom Blender Model

To replace the placeholder wireframe box with your own 3D model exported from Blender (GLTF/GLB format):

1. **Export from Blender**:
   - In Blender, choose `File > Export > glTF 2.0 (.gltf/.glb)`.
   - Recommended settings: Include materials, transform +Y up, and apply modifiers.
2. **Move into Project**:
   - Copy the exported `.gltf` or `.glb` file (and its textures, if separate) into your project folder (e.g., you can create an `assets/` subfolder).
3. **Configure `config.js`**:
   - Open `config.js`.
   - Locate the object with `id: 'user_gltf_model'`.
   - Update the `url` property to point to your file:
     ```javascript
     {
       id: 'user_gltf_model',
       type: 'model',
       url: './assets/your_model_name.glb', // path to your model file
       position: [8, 0, -2],
       scale: [1.5, 1.5, 1.5], // adjust size scaling
       rotation: [0, -30, 0], // adjust rotation in degrees
       interactive: true,
       info: 'This is my custom Faculty Building modeled in Blender!',
       label: 'My Custom Building'
     }
     ```
   - Save the file and refresh your browser. The engine will automatically load your model, apply lighting and shadows, and enable click hover/raycast detection.

---

## 📂 Project Structure

- `index.html` - HTML structure, metadata, CDN import mappings, and UI overlay markup.
- `styles.css` - Custom CSS styling, animations, responsive grid layouts, and glassmorphic HUD.
- `config.js` - Central scene configuration object (`sceneConfig`) containing coordinates, sizes, lighting thresholds, instructions, and placeholder models.
- `app.js` - Core rendering code, Three.js setup, shape parser, raycaster highlight systems, door/day-night animation engines.

---

## 🌐 Deployment Ready (Vercel)

The project requires **no build step** (pure vanilla HTML/JS/CSS). To deploy online:
1. Initialize a Git repository in this folder: `git init`
2. Commit all files and push them to a GitHub repository.
3. Import the repository into [Vercel](https://vercel.com).
4. Vercel will auto-detect it as a static site and deploy it immediately, providing you with a live URL.

