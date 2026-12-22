# The House Tour

A small, static house-tour site built from the supplied home-plan details. It summarizes the rooms and floor areas without reproducing the copyrighted blueprint sheets or publishing identifying property details.

## Run locally

Open `index.html` in a browser, or start a static server from the repository root:

```sh
python3 -m http.server 8000
```

## Publish with GitHub Pages

The workflow in `.github/workflows/pages.yml` publishes the site from the `main` branch on each push. GitHub Pages must be enabled for the repository with **GitHub Actions** as the build and deployment source. A public Pages site requires this repository to be public on plans that do not support private-repository Pages.
