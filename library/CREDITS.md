# OnRepeat exercise sources

OnRepeat adapts the public-domain exercise names, categories and instructions from [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) and adds machine-specific entries. The app uses its own muscle maps. No original photographs from Free Exercise DB are included.

## Exercise demonstrations

- [Movepedia](https://github.com/HediBannour/free-exercise-db-animations/tree/e74b07e93983557a45e99073df2c4b287ba80cb1), TalktoFit 3D exercises, human-muscle-rig, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The WebP loops and JPEG stills under `demo/movepedia` come from the matching exercise folders. The README screenshot shows a frame from the wide-grip lat pulldown.
- © 2026 Robin Jüngerich · [Exercise Animations](https://github.com/RobinJue/free-exercise-animations) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The GIF loops and PNG thumbnails under `demo/robin` come from the public v0.3 collection.

OnRepeat renamed the files and kept the original artwork. The exercise picker uses stills. The workout card and Technique view use the matching animation unless the user chooses a still or prefers reduced motion. Variations are noted in Technique.

## Updating the media

The normal build reads the checked-in files. To refresh them, review the upstream matches and the exceptions in [the import script](../scripts/import-demos.cjs). Run the following from the project root with local copies of both repositories.

```sh
node scripts/import-demos.cjs /path/to/free-exercise-db-animations /path/to/free-exercise-animations
npm test
```

Review changed matches, remove any unreferenced files, and keep local workout IDs stable. [The mapping](demos.js) links plan exercises to the upstream assets.

## Movepedia source notices

The following notices are from the project's [credits file](https://github.com/HediBannour/free-exercise-db-animations/blob/e74b07e93983557a45e99073df2c4b287ba80cb1/CREDITS.md).

| Part | Author and source | Licence |
|---|---|---|
| The pictures and films in this repository | [Movepedia](https://github.com/HediBannour/movepedia) | CC BY 4.0, text in [`LICENSE`](https://creativecommons.org/licenses/by/4.0/legalcode.en) |
| The movements | [TalktoFit 3D exercises](https://github.com/cihataykas/talktofit-3d-exercises) 2.0.0, Copyright (c) 2026 Mustafa Cihat Aykaş: 312 of the 600 movements shown here. The 288 others were written for Movepedia with the same program. In `matches.json`, `"movement"` says where each one comes from | MIT, text below |
| The gym machines | TalktoFit 3D exercises, and [gym3d](https://github.com/devteamdrew/gym3d), Copyright (c) 2026 devteamdrew | MIT, text below |
| The bodies | [human-muscle-rig](https://github.com/robin38n/human-muscle-rig) 1.1.1, © 2026 Robin Neubauer, adapted from [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html), © The Database Center for Life Science licensed under CC Attribution 4.0 International. Proportions modified for Movepedia | CC BY 4.0 |
| The names and identifiers of the exercises | [free-exercise-db](https://github.com/yuhonas/free-exercise-db) | Public domain (The Unlicense) |

No photo of free-exercise-db is in this repository.

## MIT licence of TalktoFit 3D exercises and gym3d

Copyright (c) 2026 Mustafa Cihat Aykaş
Copyright (c) 2026 devteamdrew

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
