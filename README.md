# spirekeeper-site

The website for Spirekeeper at https://spirekeeper.com (GitHub Pages, branch `main`).

The page itself is written in the `wildlogic-site` repo (`build.py`). To update this site after that page changes:

```
python3 sync.py /path/to/wildlogic-site
```

Then commit and push. Do not edit `index.html` by hand: the next sync replaces it.
