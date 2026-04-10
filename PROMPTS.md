# PROMPTS.md - NetConnect Vibe Coding Documentation

This file documents the key prompts used to build the **NetConnect** Social Networking Platform using AI (Vibe Coding).

## Project Overview
NetConnect is a feature-rich social media platform built with a Node.js/Express backend and a React/Vite frontend, featuring a modern "Glassmorphism" UI.

## Key Prompts Used

### 1. Project Initialization & Architecture
**Prompt:** "Create a new social networking platform named NetConnect. Setup a backend using Node.js, Express, and Mongoose on port 5001. Setup a frontend using React and Vite. Implement a dark-themed Glassmorphism UI."

### 2. Backend Feature Expansion
**Prompt:** "Update the backend server.js to include a Post schema with support for content, images, likes, and nested comments. Add endpoints for creating posts, liking posts, and adding comments. Also, add a 'Users List' endpoint for discovery."

### 3. Frontend Component Development
**Prompt:** "Create a comprehensive App.jsx for NetConnect. Include a functional Navbar, an Auth component for Login/Register, a News Feed for viewing and creating posts, a Discover page to find new people, and a Profile page. Use DiceBear for user avatars."

### 4. UI/UX Polishing
**Prompt:** "Refine the App.css to implement a high-quality Glassmorphism aesthetic. Use backdrop filters, semi-transparent backgrounds (rgba), subtle borders, and vibrant gradients for buttons and text. Ensure the layout is responsive and looks premium."

### 5. Debugging & Logic Fixes
**Prompt:** "Fix the ObjectId comparison logic in the social endpoints. Ensure that comparisons between user IDs and arrays of IDs are handled by converting ObjectIds to strings."

## Team Workflow & Challenges
- **Merging:** Used GitHub branches for individual feature development.
- **Challenges:** Handling real-time updates for likes/comments without WebSockets (solved using state polling and refetching).
- **Vibe Coding Benefit:** Accelerated UI design and boilerplate generation, allowing the team to focus on feature logic and user experience.
