/**
 * The word lists of the STE check of the kit at commit 097dffae3c88a8de0399caedc6dc0a19df08f786.
 * Written by scripts/ste_data.py. Do not edit.
 *
 * The files participles.txt, verbs.txt and abbreviations.txt in this folder are a copy of
 * lists of scripts/ste-lint.py in https://github.com/danyuchn/asd-ste100-skill
 * (commit d714e5364e16825dbb6fe7194671d6a435e9fb3f). They have this license:
 *
 * MIT License
 *
 * Copyright (c) 2026 Dustin Yuchen Teng
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

export const STE_LISTS: Readonly<Record<string, string>> = {
  "abbreviations.txt": "vs.\ncf.\napprox.\nmr.\nmrs.\nms.\ndr.\nfig.\nno.\n",
  "not-ing.txt": "anything\nbring\nceiling\ndocstring\ndrawing\neverything\nheading\nking\nnothing\nring\nsetting\nsomething\nspring\nsting\nstring\nthing\nwarning\nwing\n",
  "participles.txt": "given\ntaken\nmade\ndone\nfound\nseen\nknown\nshown\nwritten\nbuilt\nsent\nset\nrun\nread\nkept\nheld\nleft\nput\n",
  "verbs.txt": "check verify confirm validate\ndelete remove erase\nstart launch begin initiate\nstop halt terminate\nshow display\nuse utilize employ\nfix repair correct\nsend transmit\nget retrieve fetch obtain\nchange modify alter\n",
};
