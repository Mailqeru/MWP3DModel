/**
 * =========================================================================
 * UTM Campus Tour - Scene Configuration Object
 * =========================================================================
 * 
 * This file contains all the layout, object definitions, colors, text,
 * and settings for the 3D scene.
 * 
 * --- HOW TO MODIFY THIS CONFIGURATION ---
 * 
 * 1. EDITING GENERAL SETTINGS (Fog, Camera, Lights):
 *    Modify the values under `sceneSettings`. You can change background 
 *    colors, enable/disable the grid helper, or set the default camera view.
 * 
 * 2. ADDING A BASIC PRIMITIVE OBJECT:
 *    Add a new object dictionary to the `objects` array:
 *    {
 *      id: 'unique_id',
 *      type: 'box' | 'sphere' | 'cylinder' | 'cone' | 'plane',
 *      position: [X, Y, Z], // Center coordinate
 *      size: [width, height, depth], // For box/plane
 *      // OR radius: R, height: H, (for cylinder, sphere, cone)
 *      color: 0xHEXCODE, // Material color
 *      rotation: [degX, degY, degZ], // Rotation in degrees (optional)
 *      interactive: true, // If true, triggers hover effects and clicks
 *      info: 'Info text that pops up when clicked.'
 *    }
 * 
 * 3. ADDING A GROUPED OBJECT (e.g. a Tree, Bus Stop, or Custom Structure):
 *    Set `type: 'group'`. Instead of size, specify a `children` array:
 *    {
 *      id: 'my_group',
 *      type: 'group',
 *      position: [X, Y, Z],
 *      children: [
 *        { type: 'cylinder', position: [subX, subY, subZ], radius: 0.2, height: 2, color: 0x8B4513 },
 *        { type: 'sphere', position: [subX, subY, subZ], radius: 1.5, color: 0x228B22 }
 *      ],
 *      interactive: true,
 *      info: 'Group description'
 *    }
 * 
 * 4. LOADING YOUR OWN 3D MODEL (GLTF / GLB format):
 *    You can replace primitives with your own custom 3D model built in Blender!
 *    Simply upload the file to your project directory (e.g., inside an "assets" folder)
 *    and add this object to the array:
 *    {
 *      id: 'my_blender_model',
 *      type: 'model',
 *      url: 'assets/my_model.gltf', // Path to your GLTF/GLB file
 *      position: [X, Y, Z],
 *      scale: [scaleX, scaleY, scaleZ], // Scale factor (optional, defaults to [1,1,1])
 *      rotation: [degX, degY, degZ], // Rotation in degrees (optional)
 *      interactive: true,
 *      info: 'This is my custom 3D Model loaded from Blender!'
 *    }
 *    NOTE: If the model file is not found or fails to load, the core script
 *    will render a wireframe cube placeholder at that position to prevent crashes.
 * 
 * =========================================================================
 */

const sceneConfig = {
  // Global environment and camera parameters
  sceneSettings: {
    // Background and Fog colors
    backgroundDay: 0xe2e8f0,    // Sleek bright light-slate/grey
    backgroundNight: 0x020617,  // Deep dark blue/black
    
    fog: {
      enabled: false,
      colorDay: 0xe2e8f0,
      colorNight: 0x020617,
      near: 15,
      far: 60
    },

    // Camera initial position [X, Y, Z]
    cameraStart: [52.39, 250, 180],
    cameraLookAt: [52.39, 7, 12.51],

    // Helper grids
    gridHelper: {
      enabled: false,
      size: 40,
      divisions: 40,
      color1: 0x800000,
      color2: 0x444444
    },

    // Lighting Intensities
    lights: {
      ambientDay: 0.4,
      ambientNight: 0.3,
      directionalDay: 1.4,
      directionalNight: 0.1,
      directionalDayColor: 0xffffff,
      directionalNightColor: 0x8a95ff,
      sunPosition: [15, 30, 15]
    }
  },

  // 3D Objects rendering in the tour
  objects: [
    // ----------------------------------------------------
    // ARKED MERANTI FBX MODEL
    // ----------------------------------------------------
    {
      id: 'arked_meranti_model',
      type: 'model',
      url: './assets/arkedmeranti_colored.glb',
      position: [0, -2, 0],
      scale: [1.5, 1.5, 1.5], // Scaled to fit scene bounds perfectly
      rotation: [0, 0, 0],
      interactive: false
    },

    // ----------------------------------------------------
    // INTERACTIVE ROOM HOTSPOTS (FLOATING LABELS)
    // ----------------------------------------------------
    {
      id: 'hotspot_zus_coffee',
      type: 'group',
      position: [271.61, 6.5, -5.00],
      fppOffset: [0, 0, 30],
      interactive: true,
      info: 'Zus Coffee – Premium local coffee chain serving specialty espresso drinks, signature frappes, and pastries. Website: <a href="https://zuscoffee.com/" target="_blank" style="color: #D4AF37; text-decoration: underline;">zuscoffee.com</a>',
      label: 'Zus Coffee',
      children: [
        { type: 'cylinder', position: [0, 0.1, 0], radius: 0.25, height: 0.2, color: 0xD4AF37 }
      ]
    },
    {
      id: 'hotspot_lemon_tree',
      type: 'group',
      position: [380.81, 6.5, -231.53],
      fppOffset: [-40, 0, 0],
      interactive: true,
      info: 'Lemon Tree Café – A modern café serving a delightful selection of Western cuisine, handcrafted beverages, signature pastries, and freshly baked desserts in a warm and inviting atmosphere. Website: <a href="https://lemontree.com.my/" target="_blank" style="color: #D4AF37; text-decoration: underline;">lemontree.com.my</a>',
      label: 'Lemon Tree',
      children: [
        { type: 'cylinder', position: [0, 0.1, 0], radius: 0.25, height: 0.2, color: 0xD4AF37 }
      ]
    },
    {
      id: 'hotspot_richiamo_coffee',
      type: 'group',
      position: [246.07, 6.5, 202.73],
      fppOffset: [0, 0, -35],
      interactive: true,
      info: 'Richiamo Coffee – Cozy campus coffee shop offering affordable premium coffee, local traditional meals, and western favorites for students. Website: <a href="https://richiamocoffee.com/" target="_blank" style="color: #D4AF37; text-decoration: underline;">richiamocoffee.com</a>',
      label: 'Richiamo Coffee',
      children: [
        { type: 'cylinder', position: [0, 0.1, 0], radius: 0.25, height: 0.2, color: 0xD4AF37 }
      ]
    },
    {
      id: 'hotspot_mynews',
      type: 'group',
      position: [438.43, 7.0, 331.21],
      fppOffset: [-40, 0, 0],
      interactive: true,
      info: 'myNEWS – One-stop convenience store selling daily essentials, snacks, fresh bakery, printing/reload services, and chilled beverages. Website: <a href="https://www.mynews.com.my/" target="_blank" style="color: #D4AF37; text-decoration: underline;">mynews.com.my</a>',
      label: 'myNEWS',
      children: [
        { type: 'cylinder', position: [0, 0.1, 0], radius: 0.25, height: 0.2, color: 0xD4AF37 }
      ]
    },
    {
      id: 'hotspot_food_court',
      type: 'group',
      position: [120.03, 4.0, 61.53],
      fppOffset: [0, 0, 35],
      interactive: true,
      info: 'Arked Meranti Food Court – The main campus dining hall featuring a wide range of affordable local Malay, Chinese, and Indian cuisine stalls.',
      label: 'Food Court',
      children: [
        { type: 'cylinder', position: [0, 0.1, 0], radius: 0.25, height: 0.2, color: 0xD4AF37 }
      ]
    },
    {
      id: 'hotspot_tealive',
      type: 'group',
      position: [50.02, 7.0, -338.24],
      fppOffset: [0, 0, 35],
      interactive: true,
      info: 'Tealive – Malaysia\'s favorite bubble tea brand offering signature milk teas, fruit teas, boba toppings, and snacks. Website: <a href="https://www.tealive.com.my/" target="_blank" style="color: #D4AF37; text-decoration: underline;">tealive.com.my</a>',
      label: 'Tealive',
      children: [
        { type: 'cylinder', position: [0, 0.1, 0], radius: 0.25, height: 0.2, color: 0xD4AF37 }
      ]
    }
  ],

  // Text configuration for HUD and Welcome Panel
  ui: {
    title: 'Interactive 3D Arked Meranti Tour',
    subtitle: 'UTM Student Arcade & Plaza',
    description: 'Explore the virtual 3D replica of Arked Meranti at Universiti Teknologi Malaysia (UTM). Orbit, zoom, and click interactive hotspots to navigate the student plaza.',
    instructions: 'W, A, S, D or Arrow keys to walk/pan. Left click + drag to orbit. Scroll wheel to zoom. Click labels for more details.',
    buttonText: 'Explore Arked Meranti'
  }
};
