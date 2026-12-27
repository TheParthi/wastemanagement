# Face finder

**Live demo: https://theparthi.github.io/wastemanagement/**

Add photos of the people you are looking for, then a group photo. The page circles and names the people it recognises. Everything runs in the browser and no photo is uploaded. If you tick “Remember these people”, their names, small face pictures and face measurements are kept in your browser until you untick it.

Despite the repository's name, there is no waste management code here. It holds a face recognition project.

## What is in it

| Folder | What it is |
|---|---|
| `Face-Detection-and-Recognition-main/` | The original Python program (OpenCV and `face_recognition`) by [Nadav Ishai](https://github.com/NadavIs56/Face-Detection-and-Recognition) |
| `docs/` | The browser version, made by Parthiban G |

## Python and browser compared

| | Python | Browser |
|---|---|---|
| Finds faces with | Haar cascade | SSD MobileNet |
| Compares faces with | dlib face recognition network | the same network, converted by face-api |
| Same person if the difference is | 0.6 or less | 0.6 or less, adjustable |
| On `images/actors.jpeg` | M. Freeman and S. Stallone | the same two, out of 15 faces |

The Python script also needs `Haarcascades/haarcascade_frontalface_default.xml`, which is not in this repository.

## Limits

It makes mistakes, and face models are less accurate for some groups of people than others. Only use photos of people who agreed to it. Do not use it to identify strangers or to make decisions about anyone.

## Credits

- Original project and sample photos: Nadav Ishai. That project has no licence file, so its author keeps all rights to it.
- [face-api](https://github.com/vladmandic/face-api) by Vladimir Mandic, MIT licence.
- Fonts: Instrument Sans and Nanum Pen Script, SIL Open Font License.
