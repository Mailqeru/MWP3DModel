const sceneConfig = {
  sceneSettings: {
    backgroundDay: 0xe2e8f0,
    backgroundNight: 0x020617,

    fog: {
      enabled: false,
      colorDay: 0xe2e8f0,
      colorNight: 0x020617,
      near: 15,
      far: 60
    },

    cameraStart: [52.39, 250, 180],
    cameraLookAt: [52.39, 7, 12.51],

    gridHelper: {
      enabled: false,
      size: 40,
      divisions: 40,
      color1: 0x800000,
      color2: 0x444444
    },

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

  objects: [
    {
      id: 'arked_meranti_model',
      type: 'model',
      url: './assets/arkedmeranti_colored.glb',
      position: [0, -2, 0],
      scale: [1.5, 1.5, 1.5],
      rotation: [0, 0, 0],
      interactive: false
    },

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
      menu: [
        { name: 'Teh Ais', price: 'RM 2.50' },
        { name: 'Teh O Ais', price: 'RM 2.00' },
        { name: 'Kopi Ais', price: 'RM 2.50' },
        { name: 'Milo Ais', price: 'RM 3.00' },
        { name: 'Sirap Bandung', price: 'RM 2.50' }
      ],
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

  ui: {
    title: 'Interactive 3D Arked Meranti Tour',
    subtitle: 'UTM Student Arcade & Plaza',
    description: 'Explore the virtual 3D replica of Arked Meranti at Universiti Teknologi Malaysia (UTM). Orbit, zoom, and click interactive hotspots to navigate the student plaza.',
    instructions: 'W, A, S, D or Arrow keys to walk/pan. Left click + drag to orbit. Scroll wheel to zoom. Click labels for more details.',
    buttonText: 'Explore Arked Meranti'
  }
};

function createChair(id, x, z, rotationY) {
  return {
    id: id,
    type: 'group',
    position: [x, 0, z],
    rotation: [0, rotationY, 0],
    interactive: false,
    children: [
      { type: 'box', position: [0, 0.9, 0], size: [1.2, 0.15, 1.2], color: 0x8b5a2b },
      { type: 'box', position: [0, 1.5, -0.55], size: [1.2, 1.0, 0.15], color: 0x8b5a2b },
      { type: 'cylinder', position: [0.5, 0.45, 0.5], radius: 0.07, height: 0.9, color: 0x2b2e33 },
      { type: 'cylinder', position: [-0.5, 0.45, 0.5], radius: 0.07, height: 0.9, color: 0x2b2e33 },
      { type: 'cylinder', position: [0.5, 0.45, -0.5], radius: 0.07, height: 0.9, color: 0x2b2e33 },
      { type: 'cylinder', position: [-0.5, 0.45, -0.5], radius: 0.07, height: 0.9, color: 0x2b2e33 }
    ]
  };
}

const chairCenter = { x: 120.0, z: 61.5 };
const chairRadius = 3;
const chairCount = 4;

for (let i = 0; i < chairCount; i++) {
  const angle = (i / chairCount) * Math.PI * 2;
  const cx = chairCenter.x + Math.cos(angle) * chairRadius;
  const cz = chairCenter.z + Math.sin(angle) * chairRadius;
  sceneConfig.objects.push(createChair('chair_' + i, cx, cz, -angle));
}