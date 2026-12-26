---
name: design-pieces
description: Single interactive 3D pieces for websites that look and move like real objects, including buttons, navigation, cards, inputs, loaders, text effects, backgrounds and 3D objects such as a wax seal you stamp, a lantern theme switch, a swinging keyring menu and a glass potion loader. Each has a live demo, source, a React wrapper and a ready prompt. Use this skill when the user wants one memorable component, a 3D or tactile button, loader, card or background, a WebGL object, or something that feels physical, magical or premium.
license: MIT
compatibility: Browser components using WebGL. Framework-free modules with React wrappers. Demos need a local web server.
metadata:
  version: "0.4.0"
---

# Pieces

One object, well lit, that does one thing perfectly when touched.

<!-- table:start -->
<!-- table:end -->

## Use a piece

1. Pick by what it has to do, then read `assets/<id>/piece.json`. It lists the files, what to touch, and a prompt that describes how it was made.
2. Copy the folder and `assets/_shared/` with its licence. Import `mount` from `<id>.js`, or use the React wrapper.
3. Pass your own words, colours and callbacks through the options. They are documented at the top of the file.
4. Use one or two on a page, and keep everything around them quiet. Load below the fold only when needed.
5. Try it on a real phone. If it stutters, lower the pixel ratio option first.

To see them, run `npm start` in the repository and open the address it prints. Browsers block these modules when a file is opened directly.

## Make a new one

Read `references/making-pieces.md`. Take the object from the client's own world. The pieces here share a world of myth and old instruments, and that will not suit a dentist.
