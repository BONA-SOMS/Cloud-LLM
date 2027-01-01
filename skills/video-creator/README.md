# Video Creator Skill

A conversational skill for video requests. It shows video-style choices when the user's preferred style is unknown, asks only for missing details, and hands the completed request to an available video-generation tool.

## Install

Copy the `video-creator/` folder into your AI application's skills directory, or load `SKILL.md` using your skill loader.

## Files

- `SKILL.md` — activation rules, interactive workflow, and tool handoff behavior.

## Important

This skill defines the conversation workflow. It does not include a video-generation model or API. The host AI must have a compatible video-generation tool connected to render videos.
