---
name: init-feature
description: Set up the repo to start work on a new feature. Takes a brief description of the feature, creates a git branch for it off main and checks it out, and adds a skeleton spec in docs/<branch-name>/spec.md. Use when the user says they are starting a new feature.
argument-hint: <brief description of the feature>
disable-model-invocation: true
---

# Initialize a new feature

Feature description: $ARGUMENTS

## 0. Get the description

If the feature description above is empty, ask the user for a brief description of the feature and wait for the answer before doing anything else.

## 1. Create the feature branch

1. Make up a short branch name that captures the feature:
   - lowercase kebab-case, 2–5 words, no more than about 40 characters
   - describe what the feature does, e.g. `add-books-by-hand`, `open-library-search`, `sign-in-with-better-auth`
   - no prefix such as `feature/`, and no issue numbers unless the user gave one
2. Check the working tree with `git status --porcelain`. If there are uncommitted changes, stop and ask the user how to handle them (commit, stash, or carry them onto the new branch) before switching branches.
3. Bring main up to date: `git fetch origin main`, then check out `main` and `git pull --ff-only origin main`. If the pull can't fast-forward, stop and tell the user.
4. Make sure the name is free: if a local or remote branch by that name already exists (`git branch -a --list '*<name>'`), pick a different name rather than reusing it.
5. Create and check out the branch: `git checkout -b <name> main`.

## 2. Create the spec skeleton

1. Create the folder `docs/<name>/`, using exactly the branch name from step 1. If it already exists, stop and ask the user rather than overwriting anything in it.
2. Write `docs/<name>/spec.md` with this skeleton. Fill in the title and the description; leave the other sections as placeholders for the user to fill in later. Use the user's description as given, only tidying grammar, and don't invent requirements.

```markdown
# <Feature title in plain words>

## Description

<the feature description, as given by the user>

## Goals

_TBD_

## Out of scope

_TBD_

## Requirements

_TBD_

## Open questions

_TBD_
```

Don't commit the new file; leave it for the user.

## Finish

Tell the user the branch name you created and that it is checked out, and give the path to the new spec file.
