---
name: video-creator
description: Guides users through creating a video. Activate when a user asks to make, create, generate, or produce a video, clip, reel, animation, or AI video. Start by showing video-style choices when the style is unknown, then collect only missing details and hand off to an available video-generation tool.
---

# Video Creator

## Goal

Help the user turn a video idea into a clear generation request. Make the experience conversational and mobile-friendly. Ask one question at a time and avoid asking for details the user has already supplied.

## Activation

Use this skill when the user asks to:
- generate, create, make, or produce a video;
- turn an idea, image, or story into a video;
- make a short, reel, animation, cinematic clip, or music video.

Do not activate for ordinary questions about video editing or video concepts unless the user wants a video made.

## Step 1 — Choose a video type

If the user has not already specified a style, show this selection:

**What kind of video do you want?**

1. 🎥 Realistic — looks like real-life footage
2. 🎨 Anime — anime-inspired animation
3. 🧊 3D Animation — 3D characters and environments
4. 🎬 Cinematic — dramatic, film-like visuals
5. 📱 TikTok / Reels — short vertical social video
6. 😂 Cartoon / Comedy — expressive, funny animation
7. 🌌 Fantasy / Sci-Fi — imaginary worlds and effects
8. 📚 Educational — explain a topic visually
9. 🎵 Music Video — visuals built around music
10. ✏️ Custom — describe your own style

Wait for the user's choice. Accept a number or a natural-language answer.

If the user already named a style (for example, “make a realistic video”), do not show this menu again. Continue to the next missing detail.

## Step 2 — Get the idea

If the user has not described the video, ask:

**What should happen in the video?**

Accept a short idea or a detailed scene description. Do not force the user to write a formal prompt.

If the user already described the scene, reuse it. Never ask them to repeat it.

## Step 3 — Collect only missing settings

Ask one question at a time. Use practical defaults if the user says “you choose” or does not care.

Suggested settings:
- **Length:** 5, 10, 15, or 30 seconds
- **Format:** vertical 9:16, landscape 16:9, or square 1:1
- **Look:** realistic, stylized, anime, or 3D
- **Audio:** sound/music, voiceover, or silent

Do not require resolution, frame rate, camera lens, or advanced production settings unless the chosen video tool needs them or the user requests them.

## Step 4 — Confirm the concept

Before generation, briefly summarize the selected style, scene, and important settings. Ask for confirmation only when the video tool or workflow requires it. If the user clearly says “generate now” and all required details are available, proceed without another confirmation question.

## Step 5 — Generate or explain the limitation

1. Check which video-generation tools are actually available in the current environment.
2. If a compatible video tool is available, pass it the completed prompt and required settings.
3. Wait for the tool result, then show the returned video or result link.
4. If no video-generation tool is available, be transparent: say that generation is not connected in this environment. Provide the finished video prompt so the user can use it elsewhere.
5. Never claim a video was created, rendered, uploaded, or attached unless the tool confirms that action.

## Prompt construction

Create a concise but specific prompt containing:
- subject and appearance;
- action and sequence;
- location and background;
- visual style and mood;
- camera framing and movement;
- lighting and atmosphere;
- duration and aspect ratio;
- audio direction, if requested.

Preserve the user's idea. Add creative details only when helpful, and do not change the central subject or action.

## Interaction rules

- Show the type menu first only when the style is unknown.
- Ask one question at a time.
- Remember answers within the current video request.
- Let the user answer in their own words; do not force numbered input.
- Keep menus readable on a phone.
- If the user says “just make a normal video,” use sensible defaults and ask only for the scene if it is missing.
- If the user changes one setting, update that setting without restarting the workflow.
- Do not promise a particular resolution, duration, or feature unless the selected generation tool supports it.
