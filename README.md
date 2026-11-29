# ☕ Tong-er Dokan (টং-এর দোকান) — Roadside Tea Stall Simulator

> **Brew fresh cha, serve crispy snacks, survive load-shedding & monsoon rain, and enjoy the evening adda!**  
> Created by **[@NareshBaruaIsHere](https://github.com/NareshBaruaIsHere)**

---

## 📸 Screenshots

<p align="center">
  <img src="./public/assets/aistudio/image_a9c34bad.png" alt="Tong-er Dokan Title Screen & Recipe Guide" width="340" />
  &nbsp;&nbsp;&nbsp;
  <img src="./public/assets/aistudio/image_ef1c3821.png" alt="Tong-er Dokan Live Gameplay - Winter Monsoon Shift" width="340" />
</p>

---

## 🌟 About The Game

**Tong-er Dokan (টং-এর দোকান)** is a retro 16-bit pixel-art arcade time-management game inspired by bustling roadside tea stalls (*tong*). Manage your kettle, mix authentic tea recipes, serve hot snacks, and upgrade your stall while listening to customer banter (*Tong Adda*) and synthesized lo-fi chiptune melodies.

### ✨ Key Features

- **🫖 Authentic Cha & Snack Crafting**:
  - **Lal Cha (লাল চা)** — `Tea + Sugar` (`৳10`)
  - **Dudh Cha (দুধ চা)** — `Tea + Milk + Sugar` (`৳15`)
  - **Lebu Cha (লেবু চা)** — `Tea + Lemon + Sugar` (`৳15`)
  - **Malai Cha (মালাই চা)** — `Tea + Milk + Sugar + Malai` (`৳25`, Shop Upgrade)
  - **Direct-Tap Snacks** — **Biscuit** (`৳10`), **Shingara** (`৳15`), and **Somucha** (`৳20`, Shop Upgrade)
- **🎓 Interactive Day 1 Tutorial**: Step-by-step on-screen guide (`1.KETTLE → 2.MIX → 3.SERVE`) with glowing control highlights to help new players master the stall in seconds.
- **❄️☀️ 7-Day Seasonal Theme Manager**:
  - **Winter Cycle (Days 1–7)**: Misty blue night sky, steaming hot cups, and customers dressed in warm winter scarves & shawls.
  - **Summer Cycle (Days 8–14)**: Warm golden evening sky, iced drinks with floating ice cubes, and breezy summer attire.
- **🌧️⚡ Dynamic Weather & Events**:
  - **Monsoon Rain (বৃষ্টি)**: Raindrops patter against the tin roof while customers crave extra hot cha and crispy snacks.
  - **Load-Shedding (লোডশেডিং)**: Sudden power cuts plunge the stall into darkness—rely on your glowing hurricane lantern (or upgrade to an Emergency Charger Light!).
- **🧑🏽‍🤝‍🧑🏻 Lively Customer Archetypes**:
  - **Rickshaw Mama (রিকশা মামা)**, **Varsity/College Student (ভার্সিটি ছাত্র)**, **Office Boro Bhai (অফিসের বড় ভাই)** (pays **2x Tips** for fast service!), and **Adda Group (আড্ডা পার্টি)** ordering multi-item combos.
  - Subtle pixel-art idle animations including blinking, weight shifting, head bobbing, and scarf swaying.
- **🛠️ Dokan Upgrades & Achievements**:
  - Spend your hard-earned Taka (`৳`) in the end-of-day **Daily Hisab (দৈনিক হিসাব)** shop to unlock a **Second Kettle**, **Emergency Charger Light**, **Malai Cha**, **Somucha Tray**, and **SpecialSylhetiCha**.
  - Unlock **5 Dokan Badges** and share your score card with friends.
- **🔊 Custom Web Audio Chiptune & Mobile Loudness Boost**:
  - 100% procedural Web Audio API synthesizer with gentle pentatonic night melodies, rain ambience, kettle boil whistles, and a built-in **Phone Speaker Boost** (`DynamicsCompressorNode`) for crystal-clear audio on mobile devices.

---

## 🎮 Controls (Touch & Keyboard)

| Action | Touch / Mouse | Keyboard Shortcut |
| :--- | :--- | :--- |
| **Brew / Pour Kettle 1** | Tap `KETTLE [1]` or Canvas Kettle | `1` |
| **Brew / Pour Kettle 2** *(Upgrade)* | Tap `K2` or Canvas Kettle 2 | `7` |
| **Add Sugar (চিনি)** | Tap `SUGAR` | `2` |
| **Add Milk (দুধ)** | Tap `MILK` | `3` |
| **Add Lemon (লেবু)** | Tap `LEMON` | `4` |
| **Add Biscuit (বিস্কুট)** | Tap `BISCUIT` | `5` |
| **Add Shingara (সিঙ্গারা)** | Tap `SHINGARA` | `6` |
| **Add Malai (মালাই)** *(Upgrade)* | Tap `MALAI` | `8` |
| **Add Somucha (সমুচা)** *(Upgrade)* | Tap `SOMUCHA` | `9` |
| **Serve Customer** | Tap Customer on Canvas or Slot Bar | `Space` / `Enter` |
| **Clear Serving Tray** | Tap `CLEAR TRAY` | `Backspace` |
| **Pause / Settings** | Tap `II` in Top HUD | `Esc` / `P` |

---

## 🚀 Getting Started Locally

### Prerequisites
- **Node.js** `v18+` (or **Bun**)

### Installation & Run

```bash
# 1. Install dependencies
npm install --legacy-peer-deps

# 2. Start the development server on http://localhost:3000
npm run dev
```

### Build for Production (Vercel / itch.io)

```bash
# Build static production bundle into /dist
npm run build

# Preview production build locally
npm run preview
```

- **Vercel Deployment**: Ready out-of-the-box with `vercel.json` and `.npmrc` configured.
- **itch.io HTML5 Upload**: Uses relative asset paths (`base: './'` in `vite.config.ts`) so you can zip the contents of the `dist/` folder and upload directly to itch.io.

### Run Unit Tests

```bash
npm test
```

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4
- **Rendering**: HTML5 2D Canvas (`320×170` native pixel-art buffer with crisp `image-rendering: pixelated` scaling)
- **Audio**: Zero-dependency procedural Web Audio API synthesizer & multi-band dynamics compressor
- **Build Tool**: Vite

---

## 👤 Author & Credits

- **GitHub**: [github.com/NareshBaruaIsHere](https://github.com/NareshBaruaIsHere)

If you enjoy running your own **Tong-er Dokan**, don't forget to ⭐ star the repository and follow on GitHub!
