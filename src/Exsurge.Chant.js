//
// Author(s):
// Fr. Matthew Spencer, OSJ <mspencer@osjusa.org>
//
// Copyright (c) 2008-2016 Fr. Matthew Spencer, OSJ
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in
// all copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
// THE SOFTWARE.
//

import { ChantLine } from "./Exsurge.Chant.ChantLine.js";
import { InsertionCursor } from "./Exsurge.Chant.Signs.js";
import { Pitch, Rect, Step } from "./Exsurge.Core.js";
import {
  Annotation,
  ChantLayoutElement,
  ChantNotationElement,
  DropCapImage,
  GlyphCode,
  GlyphVisualizer,
  QuickSvg,
  TextLeftRight,
  TextSpan
} from "./Exsurge.Drawing.js";
import { Gabc } from "./Exsurge.Gabc.js";
import { Titles } from "./Exsurge.Titles.js";

export var LiquescentType = {
  None: 0,

  // flags that can be combined, though of course it
  // it doesn't make sense to combine some!
  Large: 1 << 0,
  Small: 1 << 1,
  Ascending: 1 << 2,
  Descending: 1 << 3,
  InitioDebilis: 1 << 4,

  // handy liquescent types
  LargeAscending: (1 << 0) | (1 << 2),
  LargeDescending: (1 << 0) | (1 << 3),
  SmallAscending: (1 << 1) | (1 << 2),
  SmallDescending: (1 << 1) | (1 << 3)
};

export var NoteShape = {
  // shapes
  Default: 0,
  Virga: 1,
  Inclinatum: 2,
  Quilisma: 3,
  Stropha: 4,
  Oriscus: 5
};

export var NoteShapeModifiers = {
  // flags which modify the shape
  // not all of them apply to every shape of course
  None: 0,
  Ascending: 1 << 0,
  Descending: 1 << 1,
  Cavum: 1 << 2,
  Stemmed: 1 << 3,
  Linea: 1 << 4,
  Reverse: 1 << 5
};

/**
 * @class
 */
export class Note extends ChantLayoutElement {
  /**
   * @para {Pitch} pitch
   */
  constructor(pitch) {
    super();

    if (typeof pitch !== "undefined") this.pitch = pitch;
    else this.pitch = null;

    this.glyphVisualizer = null;

    // The staffPosition on a note is an integer that indicates the vertical position on the staff.
    // 0 is the space just below the lowest line on the staff (equivalent to gabc 'c'). Positive numbers go up
    // the staff, and negative numbers go down, i.e., 1 is gabc 'd', 2 is gabc 'e', -1 is gabc 'b', etc.
    this.staffPosition = 4;
    this.liquescent = LiquescentType.None;
    this.shape = NoteShape.Default;
    this.shapeModifiers = NoteShapeModifiers.None;

    // notes keep track of the neume they belong to in order to facilitate layout
    // this.neume gets set when a note is added to a neume via Neume.addNote()
    this.neume = null;

    // various markings that can exist on a note, organized by type
    // for faster access and simpler code logic
    this.episemata = [];
    this.morae = []; // silly to have an array of these, but gabc allows multiple morae per note!

    // these are set on the note when they are needed, otherwise, they're undefined
    // this.ictus
    // this.accuteAccent
    // this.braceStart
    // this.braceEnd
  }

  setGlyph(ctxt, glyphCode) {
    if (this.glyphVisualizer) this.glyphVisualizer.setGlyph(ctxt, glyphCode);
    else this.glyphVisualizer = new GlyphVisualizer(ctxt, glyphCode);

    this.glyphVisualizer.setStaffPosition(ctxt, this.staffPosition);

    // assign glyphvisualizer metrics to this note
    this.bounds.x = this.glyphVisualizer.bounds.x;
    this.bounds.y = this.glyphVisualizer.bounds.y;
    this.bounds.width = this.glyphVisualizer.bounds.width;
    this.bounds.height = this.glyphVisualizer.bounds.height;

    this.origin.x = this.glyphVisualizer.origin.x;
    this.origin.y = this.glyphVisualizer.origin.y;
  }

  // a utility function for modifiers
  shapeModifierMatches(shapeModifier) {
    if (shapeModifier === NoteShapeModifiers.None)
      return this.shapeModifier === NoteShapeModifiers.None;
    else return this.shapeModifier & (shapeModifier !== 0);
  }

  draw(ctxt) {
    this.glyphVisualizer.bounds.x = this.bounds.x;
    this.glyphVisualizer.bounds.y = this.bounds.y;

    this.glyphVisualizer.draw(ctxt);
  }

  createSvgNode(ctxt) {
    this.glyphVisualizer.bounds.x = this.bounds.x;
    this.glyphVisualizer.bounds.y = this.bounds.y;
    this.svgNode = this.glyphVisualizer.createSvgNode(ctxt, this);
    return this.svgNode;
  }
  createSvgTree(ctxt) {
    this.glyphVisualizer.bounds.x = this.bounds.x;
    this.glyphVisualizer.bounds.y = this.bounds.y;
    return this.glyphVisualizer.createSvgTree(ctxt, this);
  }

  createSvgFragment(ctxt) {
    this.glyphVisualizer.bounds.x = this.bounds.x;
    this.glyphVisualizer.bounds.y = this.bounds.y;
    return this.glyphVisualizer.createSvgFragment(ctxt, this);
  }
}

export class Clef extends ChantNotationElement {
  constructor(staffPosition, octave, defaultAccidentals = null) {
    super();

    this.isClef = true;
    this.staffPosition = staffPosition;
    this.octave = octave;
    this.defaultAccidentals = defaultAccidentals;
    this.activeAccidentals = defaultAccidentals;
    this.keepWithNext = true;
  }

  resetAccidentals() {
    this.activeAccidentals = this.defaultAccidentals;
  }

  pitchToStaffPosition(pitch) {}

  performLayout(ctxt) {
    ctxt.activeClef = this;

    if (this.defaultAccidentals) {
      for (const accidental of this.defaultAccidentals) {
        accidental.performLayout(ctxt);
      }
    }

    super.performLayout(ctxt);
  }

  finishLayout(ctxt) {
    // if we have a default accidentals, then add a glyph for it now
    if (this.defaultAccidentals) {
      for (const [index, accidental] of this.defaultAccidentals.entries()) {
        var accidentalGlyph = accidental.createGlyphVisualizer(ctxt);
        accidentalGlyph.bounds.x +=
          this.visualizers[0].bounds.right() +
          accidentalGlyph.bounds.width * (index + 1) +
          ctxt.intraNeumeSpacing;
        this.addVisualizer(accidentalGlyph);
      }
    }

    super.finishLayout(ctxt);
  }

  static default() {
    return __defaultDoClef;
  }

  clone() {
    if (this.model) return this.model.clone();
    let clone = new this.constructor(
      this.staffPosition,
      this.octave,
      this.defaultAccidentals
    );
    clone.small = this.small;
    clone.sourceGabc = this.sourceGabc;
    clone.sourceIndex = this.sourceIndex;
    clone.elementIndex = this.elementIndex;
    clone.model = this;
    return clone;
  }
}

export class DoClef extends Clef {
  constructor(staffPosition, octave, defaultAccidentals = null) {
    super(staffPosition, octave, defaultAccidentals);

    this.leadingSpace = 0;
  }

  pitchToStaffPosition(pitch) {
    return (
      (pitch.octave - this.octave) * 7 +
      this.staffPosition +
      Pitch.stepToStaffOffset(pitch.step) -
      Pitch.stepToStaffOffset(Step.Do)
    );
  }

  staffPositionToPitch(staffPosition) {
    var offset = staffPosition - this.staffPosition;
    var octaveOffset = Math.floor(offset / 7);

    var step = Pitch.staffOffsetToStep(offset);

    if (this.activeAccidentals) {
      for (const accidental of this.activeAccidentals) {
        if (accidental.staffPosition === staffPosition) {
          step += accidental.accidentalType;
        }
      }
    }

    return new Pitch(step, this.octave + octaveOffset);
  }

  performLayout(ctxt) {
    super.performLayout(ctxt);

    var glyph = new GlyphVisualizer(ctxt, GlyphCode.DoClef);
    glyph.setStaffPosition(ctxt, this.staffPosition);
    this.addVisualizer(glyph);

    this.finishLayout(ctxt);
  }
}

var __defaultDoClef = new DoClef(7, 2);

export class FaClef extends Clef {
  constructor(staffPosition, octave, defaultAccidentals = null) {
    super(staffPosition, octave, defaultAccidentals);

    this.leadingSpace = 0;
  }

  pitchToStaffPosition(pitch) {
    return (
      (pitch.octave - this.octave) * 7 +
      this.staffPosition +
      Pitch.stepToStaffOffset(pitch.step) -
      Pitch.stepToStaffOffset(Step.Fa)
    );
  }

  staffPositionToPitch(staffPosition) {
    var offset = staffPosition - this.staffPosition + 3; // + 3 because it's a fa clef (3 == offset from Do)
    var octaveOffset = Math.floor(offset / 7);

    var step = Pitch.staffOffsetToStep(offset);

    if (this.activeAccidentals) {
      for (const accidental of this.activeAccidentals) {
        if (accidental.staffPosition === staffPosition) {
          step += accidental.accidentalType;
        }
      }
    }

    return new Pitch(step, this.octave + octaveOffset);
  }

  performLayout(ctxt) {
    super.performLayout(ctxt);

    var glyph = new GlyphVisualizer(ctxt, GlyphCode.FaClef);
    glyph.setStaffPosition(ctxt, this.staffPosition);
    this.addVisualizer(glyph);

    this.finishLayout(ctxt);
  }
}

export class TrebleClef extends Clef {
  constructor(staffPosition, octave, defaultAccidentals = null, small = false) {
    super(staffPosition, octave, defaultAccidentals);

    this.leadingSpace = 0;
    this.small = small;
  }

  pitchToStaffPosition(pitch) {
    return (
      (pitch.octave - this.octave) * 7 +
      this.staffPosition +
      Pitch.stepToStaffOffset(pitch.step) -
      Pitch.stepToStaffOffset(Step.So)
    );
  }

  staffPositionToPitch(staffPosition) {
    var offset = staffPosition - this.staffPosition + 4; // + 4 because it's a sol clef (4 == offset from Do)
    var octaveOffset = Math.floor(offset / 7);

    var step = Pitch.staffOffsetToStep(offset);

    if (this.activeAccidentals) {
      for (const accidental of this.activeAccidentals) {
        if (accidental.staffPosition === staffPosition) {
          step += accidental.accidentalType;
        }
      }
    }

    return new Pitch(step, this.octave + octaveOffset);
  }

  performLayout(ctxt) {
    super.performLayout(ctxt);

    var glyph = new GlyphVisualizer(
      ctxt,
      this.small ? GlyphCode.TrebleClefSmall : GlyphCode.TrebleClef
    );
    glyph.setStaffPosition(ctxt, this.staffPosition);
    this.addVisualizer(glyph);

    this.finishLayout(ctxt);
  }
}

/*
 * TextOnly
 */
export class TextOnly extends ChantNotationElement {
  constructor(sourceIndex, sourceLength) {
    super();
    this.sourceIndex = sourceIndex;
    this.sourceLength = sourceLength;
    this.sourceGabc = "";
    this.trailingSpace = 0;
  }

  performLayout(ctxt) {
    super.performLayout(ctxt);

    // add an empty glyph as a placeholder
    this.addVisualizer(new GlyphVisualizer(ctxt, GlyphCode.None));

    this.origin.x = 0;
    this.origin.y = -ctxt.staffInterval;

    this.finishLayout(ctxt);
  }
}

export class ChantLineBreak extends ChantNotationElement {
  constructor(justify) {
    super();
    this.calculatedTrailingSpace = this.trailingSpace = 0;
    this.justify = justify;
  }

  performLayout(ctxt) {
    // reset the bounds before doing a layout
    this.bounds = new Rect(0, 0, 0, 0);
  }

  clone() {
    var lb = new ChantLineBreak();
    lb.justify = this.justify;

    return lb;
  }
}

// a chant mapping is a lightweight format independent way of
// tracking how a chant language (e.g., gabc) has been
// mapped to exsurge notations.
export class ChantMapping {
  // source can be any object type. in the case of gabc, source is a text
  // string that maps to a gabc word (e.g.: "no(g)bis(fg)").
  // notations is an array of ChantNotationElements
  constructor(source, notations, sourceIndex) {
    this.source = source;
    this.notations = notations;
    this.sourceIndex = sourceIndex;
  }
}

/*
 * Score, document
 */
export class ChantScore {
  // mappings is an array of ChantMappings.
  constructor(ctxt, mappings = [], useDropCap) {
    this.mappings = mappings;

    this.lines = [];
    this.notes = [];
    this.staffLineCount = 4;
    if (ctxt) this.titles = new Titles(ctxt, this);

    this.startingClef = null;

    this.useDropCap = useDropCap;
    this.dropCap = null;
    this.dropCapLines = 1;
    // The lines the drop cap spans at its smallest (its page's own size),
    // when the caller asks for more (`dropCapLines`): then a drop cap that
    // would take more than half a line's width spans one staff fewer, down
    // to this, and the score grows to hold its bottom (layoutChantLines).
    // Null: dropCapLines is drawn as asked.
    this.dropCapSmallLines = null;

    // Wrap segments from outside the score: art of something drawn beside
    // the score (another block's drop cap picture) that lies over it. Each
    // is one straight line, {x1, y1, x2, y2} in the score's units, its ends
    // in either order; a chant line a segment passes starts to the right of
    // it (layoutLinesBesideDropCapArt). `fromTop` are measured from the
    // score's top left as its lines are drawn (createSvgNodeForEachLine), y
    // going down; `fromBottom` from its bottom left, y going UP. Null (or
    // no usable segment): the lines are laid out as without it.
    this.externalWrapSegments = null;

    this.annotation = null;

    this.compiled = false;

    this.autoColoring = true;
    this.needsLayout = true;
    this.extendLastSystemStaffLines = true;

    // valid after chant lines are created...
    this.bounds = new Rect();

    if (ctxt) this.updateNotations(ctxt);
  }

  /**
   * Make a copy of the score, only including the specified lines
   * @param  {number} startLine starting index
   * @param  {number} endLine   ending index
   * @return {ChantScore}           the partial score
   */
  copyLines(startLine, endLine) {
    let result = new ChantScore();
    result.lines = this.lines.slice(startLine, endLine);
    result.bounds = this.bounds.clone();
    let lastLine = result.lines.slice(-1)[0];
    result.bounds.height = lastLine.bounds.bottom() - lastLine.origin.y;
    if (startLine === 0) {
      result.titles = this.titles;
      result.dropCap = this.dropCap;
      result.dropCapLines = this.dropCapLines;
      result.annotation = this.annotation;
    }
    return result;
  }

  updateSelection(selection) {
    this.selection = selection;
    const elementSelection = (selection && selection.element) || {
      indices: []
    };
    const selectedIndices = elementSelection.indices;
    let insertion = elementSelection.insertion;
    if (
      !insertion &&
      selectedIndices.length === 1 &&
      this.notes[selectedIndices[0]] instanceof TextOnly
    ) {
      // if there is only one selection, and its a text only, it should display as an insertion cursor:
      insertion = { afterElementIndex: selectedIndices[0] };
    }
    // update the selected elements so that they can be given a .selected class when rendered
    for (let i = 0; i < this.notes.length; ++i) {
      let element = this.notes[i];
      element.selected = selectedIndices.includes(i);
    }
    (this.startingClef.model || this.startingClef).selected =
      selectedIndices.includes(-1);
    for (let i = 0; i < this.lines.length; ++i) {
      this.lines[i].insertionCursor = null;
    }
    // update the insertion cursor, so it can be drawn on the correct system
    this.insertionElement = null;
    let insertionLine = null;
    if (insertion) {
      if (typeof insertion.chantLine === "number") {
        insertionLine = this.lines[insertion.chantLine];
        this.insertionElement = insertionLine.startingClef;
        insertionLine.insertionCursor = new InsertionCursor();
      } else if (typeof insertion.afterElementIndex === "number") {
        this.insertionElement = this.notes[insertion.afterElementIndex];
        if (!this.insertionElement) {
          insertionLine = this.lines[0];
          this.insertionElement = insertionLine.startingClef;
        } else if (this.insertionElement.neume) {
          this.insertionElement = this.insertionElement.neume;
        }
        if (!insertionLine) {
          insertionLine =
            this.insertionElement.line || this.lines[this.lines.length - 1];
        }
        insertionLine.insertionCursor = new InsertionCursor();
      }
    }
  }

  updateNotations(ctxt) {
    var i, j, mapping, notation;

    // flatten all mappings into one array for N(0) access to notations
    this.notations = [];
    this.notes = [];
    this.hasLyrics = false;
    this.hasAboveLinesText = false;
    this.hasTranslations = false;
    const elementSelection = (this.selection && this.selection.element) || {
      indices: []
    };
    const selectedIndices = elementSelection.indices;
    let nonNoteElementCount = 0;

    // find the starting clef...
    // start with a default clef in case the notations don't provide one.
    this.startingClef = null;

    for (i = 0; i < this.mappings.length; i++) {
      mapping = this.mappings[i];
      for (j = 0; j < mapping.notations.length; j++) {
        notation = mapping.notations[j];
        notation.score = this;
        notation.mapping = mapping;

        if (!this.startingClef) {
          if (notation.isNeume) {
            this.startingClef = Clef.default();
          } else if (notation.isClef) {
            this.startingClef = notation;
            continue;
          }
        }

        notation.notationIndex = this.notations.push(notation) - 1;
        if (!this.hasLyrics && notation.hasLyrics()) this.hasLyrics = true;
        if (!this.hasAboveLinesText && notation.alText)
          this.hasAboveLinesText = true;
        if (!this.hasTranslations && notation.translationText)
          this.hasTranslations = true;

        // Update this.notes and find element indices:
        let elements = notation.notes || [notation];
        for (let element of elements) {
          let elementIndex = (element.elementIndex =
            this.notes.push(element) - 1);
          if (element instanceof Note) {
            element.noteIndex = elementIndex - nonNoteElementCount;
          } else {
            ++nonNoteElementCount;
          }

          element.selected = selectedIndices.includes(elementIndex);
        }
      }
    }

    // if we've reached this far and we *still* don't have a clef, then there aren't even
    // any neumes in the score. still, set the default clef just for good measure
    if (!this.startingClef) this.startingClef = Clef.default();
    this.startingClef.elementIndex = -1;

    // update drop cap
    if (this.useDropCap) this.recreateDropCap(ctxt);
    else this.dropCap = null;

    this.needsLayout = true;
  }

  recreateDropCap(ctxt) {
    this.dropCap = null;

    // find the first notation with lyrics to use
    for (var i = 0; i < this.notations.length; i++) {
      if (
        this.notations[i].hasLyrics() &&
        this.notations[i].lyrics[0] !== null &&
        this.notations[i].lyrics[0].spans &&
        this.notations[i].lyrics[0].spans.length
      ) {
        let notation = this.notations[i],
          lyrics = notation.lyrics[0];

        // Extract the drop cap letter
        var letter = lyrics.spans[0].text.slice(0, 1).toUpperCase();

        // Branch: image-based drop cap if map entry exists
        if (ctxt.dropCapImageMap && ctxt.dropCapImageMap[letter]) {
          const img = ctxt.dropCapImageMap[letter];
          this.dropCap = new DropCapImage(
            ctxt, img.url, img.width, img.height,
            img.baselineRatio, img.paddingLeft, img.paddingRight,
            img.box, img.layer, img.wrapBelow
          );
          // Strip the letter from lyrics (same as generateDropCap)
          lyrics.dropCap = this.dropCap;
          lyrics.spans[0].text = lyrics.spans[0].text.slice(1);
          lyrics.text = lyrics.text.slice(1);
          lyrics.centerStartIndex--;
        } else if (this.useDropCap) {
          this.dropCap = lyrics.generateDropCap(ctxt);
        } else {
          lyrics.dropCap = null;
          lyrics.generateSpansFromText(ctxt, lyrics.originalText);
        }
        notation.needsLayout = true;
        return;
      }
    }
  }

  /**
   * Shared layout initialization method for performLayout() and performLayoutAsync()
   * @param  {ChantContext} ctxt
   */
  initializeLayout(ctxt) {
    // setup the context
    ctxt.activeClef = this.startingClef;
    ctxt.notations = this.notations;
    ctxt.currNotationIndex = 0;
    ctxt.staffLineCount = this.staffLineCount;

    if (this.dropCap) this.dropCap.recalculateMetrics(ctxt);

    if (this.annotation) this.annotation.recalculateMetrics(ctxt);
  }

  // this is the the synchronous version of performLayout that
  // process everything without yielding to any other workers/threads.
  // good for server side processing or very small chant pieces.
  performLayout(ctxt, force) {
    if (!force && this.needsLayout === false) return; // nothing to do here!

    ctxt.updateHyphenWidth();

    this.initializeLayout(ctxt);

    for (let i = 0; i < this.notations.length; i++) {
      let notation = this.notations[i];
      if (force || notation.needsLayout) {
        ctxt.currNotationIndex = i;
        notation.performLayout(ctxt);
      }
    }

    this.needsLayout = false;
  }

  // for web applications, probably performLayoutAsync would be more
  // apppropriate that the above performLayout, since it will process
  // the notations without locking up the UI thread.
  performLayoutAsync(ctxt, finishedCallback) {
    if (this.needsLayout === false) {
      if (finishedCallback) setTimeout(() => finishedCallback(), 0);

      return; // nothing to do here!
    }

    if (ctxt.onFontLoaded) {
      ctxt.onFontLoaded.push(() =>
        this.performLayoutAsync(ctxt, finishedCallback)
      );
      return;
    }

    // check for sane value of hyphen width:
    ctxt.updateHyphenWidth();
    if (
      !ctxt.hyphenWidth ||
      ctxt.hyphenWidth / ctxt.textStyles.lyric.size > 0.6
    ) {
      setTimeout(() => {
        this.performLayoutAsync(ctxt, finishedCallback);
      }, 100);
      return;
    }

    this.initializeLayout(ctxt);

    setTimeout(() => this.layoutElementsAsync(ctxt, 0, finishedCallback), 0);
  }

  layoutElementsAsync(ctxt, index, finishedCallback) {
    if (index >= this.notations.length) {
      this.needsLayout = false;

      if (finishedCallback) setTimeout(() => finishedCallback(), 0);

      return;
    }

    if (index === 0) ctxt.activeClef = this.startingClef;

    var timeout = new Date().getTime() + 50; // process for fifty milliseconds
    do {
      var notation = this.notations[index];
      if (notation.needsLayout) {
        ctxt.currNotationIndex = index;
        notation.performLayout(ctxt);
      }

      index++;
    } while (index < this.notations.length && new Date().getTime() < timeout);

    // schedule the next block of processing
    setTimeout(
      () => this.layoutElementsAsync(ctxt, index, finishedCallback),
      0
    );
  }

  layoutChantLines(ctxt, width, finishedCallback) {
    this.lines = [];

    if (ctxt.mergeAnnotationWithTextLeft && this.annotation && !this.dropCap) {
      let annotation = this.annotation,
        annotationSpans = annotation.annotations
          ? annotation.annotations.map((annotation) => annotation.spans)
          : [annotation.spans];
      this.overrideTextLeft = new TextLeftRight(ctxt, "", "textLeft");
      if (ctxt.mapAnnotationSpansToTextLeft) {
        annotationSpans = annotationSpans.map(
          ctxt.mapAnnotationSpansToTextLeft
        );
      }
      this.overrideTextLeft.spans = ctxt.mergeAnnotationWithTextLeft(
        ...annotationSpans,
        this.titles.textLeft && this.titles.textLeft.spans
      );
    } else {
      this.overrideTextLeft = null;
    }

    var y = width > 0 ? this.titles.layoutTitles(ctxt, width) : 0;
    var currIndex = 0;

    ctxt.activeClef = this.startingClef;

    var spaceBetweenSystems = ctxt.staffInterval * ctxt.spaceBetweenSystems;

    // Only for a drop cap picture with a wrap line, and for wrap segments
    // from outside the score: what each line was built from, for
    // layoutLinesBesideDropCapArt to build some of them again.
    var externalWrap = width > 0 ? this.usableExternalWrapSegments() : null;
    var wrapStates =
      (width > 0 &&
        this.dropCap instanceof DropCapImage &&
        this.dropCap.wrapBelow) ||
      externalWrap
        ? []
        : null;

    do {
      if (wrapStates) wrapStates.push(this.lineBuildState(ctxt, currIndex));
      var line = new ChantLine(this);

      line.buildFromChantNotationIndex(ctxt, currIndex, width);
      currIndex = line.notationsStartIndex + line.numNotationsOnLine;
      line.performLayout(ctxt);
      line.elementIndex = this.lines.length;
      this.lines.push(line);

      line.bounds.y = -line.bounds.y + y;
      y += line.bounds.height + spaceBetweenSystems;
    } while (currIndex < this.notations.length);

    // Force placeholder staff line(s) when dropCapLines > 1 but chant fits on fewer lines.
    // These are used for drop cap sizing only and removed after positioning.
    if (this.dropCapLines > 1 && this.dropCap && this.lines.length < this.dropCapLines) {
      while (this.lines.length < this.dropCapLines) {
        var emptyLine = new ChantLine(this);
        emptyLine.buildFromChantNotationIndex(ctxt, this.notations.length, width);
        emptyLine.performLayout(ctxt);
        emptyLine.elementIndex = this.lines.length;
        emptyLine.isPlaceholder = true;
        this.lines.push(emptyLine);
        emptyLine.bounds.y = -emptyLine.bounds.y + y;
        y += emptyLine.bounds.height + spaceBetweenSystems;
      }
    }

    // Multi-line drop cap: two-pass layout
    // The drop cap sizes to fill from one staff interval above the top staff
    // line down to line N's lyric baseline, giving a consistent size for all
    // letters regardless of glyph metrics or annotation presence.
    if (this.dropCapLines > 1 && this.dropCap && this.lines.length >= 2) {
      var actualDropCapLines = Math.min(this.dropCapLines, this.lines.length);
      var dcFirstLine = this.lines[0];
      var dcLastLine = this.lines[actualDropCapLines - 1];

      // Target baseline for the drop cap (in line 1's local coord space via global offset)
      var targetBaseline =
        dcLastLine.bounds.y -
        dcFirstLine.bounds.y +
        dcLastLine.lyricLineBaseline;

      // Fixed top reference: one staff interval above the top staff line.
      // Staff lines are at i * staffInterval for i = -(staffLineCount*2-1)...-1,
      // so the top staff line is at -(staffLineCount*2-1) * staffInterval.
      var staffTopY = -(ctxt.staffLineCount * 2 - 1) * ctxt.staffInterval;
      var dropCapTop = staffTopY - ctxt.staffInterval;

      // Scale the drop cap so it fits from dropCapTop down to the target baseline
      var desiredOriginY = targetBaseline - dropCapTop;
      var currentOriginY = this.dropCap.origin.y;
      var scaleFactor = desiredOriginY / currentOriginY;

      // A drop cap grown past its smallest (dropCapSmallLines) that would
      // take more than half the line's width -- the letter and its padding,
      // the indent it gives the lines beside it -- spans one staff fewer:
      // the layout starts again from there, the drop cap as it was (nothing
      // above has resized it), until it fits or is back at its smallest.
      if (this.isDropCapGrown() && width > 0) {
        var projectedPadding =
          this.dropCap instanceof DropCapImage
            ? ctxt.staffInterval *
              (this.dropCap.paddingLeftMultiplier +
                this.dropCap.paddingRightMultiplier)
            : 2 * ctxt.staffInterval * ctxt.textStyles.dropCap.padding;
        var projectedWidth =
          this.dropCap.bounds.width * scaleFactor + projectedPadding;
        if (projectedWidth > width / 2) {
          this.dropCapLines -= 1;
          return this.layoutChantLines(ctxt, width, finishedCallback);
        }
      }

      // Resize the drop cap
      if (this.dropCap instanceof DropCapImage) {
        this.dropCap.rescale(scaleFactor);
        this.dropCap.paddingLeft = ctxt.staffInterval * this.dropCap.paddingLeftMultiplier;
        this.dropCap.paddingRight = ctxt.staffInterval * this.dropCap.paddingRightMultiplier;
      } else {
        ctxt.textStyles.dropCap.size = ctxt.textStyles.dropCap.size * scaleFactor;
        this.dropCap.recalculateMetrics(ctxt);
        this.dropCap.padding =
          ctxt.staffInterval * ctxt.textStyles.dropCap.padding;
      }

      // Pass 2: rebuild all lines with the new (wider) drop cap indent
      this.lines = [];
      y = width > 0 ? this.titles.layoutTitles(ctxt, width) : 0;
      currIndex = 0;
      ctxt.activeClef = this.startingClef;
      if (wrapStates) wrapStates = [];

      do {
        if (wrapStates) wrapStates.push(this.lineBuildState(ctxt, currIndex));
        var line = new ChantLine(this);
        line.buildFromChantNotationIndex(ctxt, currIndex, width);
        currIndex = line.notationsStartIndex + line.numNotationsOnLine;
        line.performLayout(ctxt);
        line.elementIndex = this.lines.length;
        this.lines.push(line);
        line.bounds.y = -line.bounds.y + y;
        y += line.bounds.height + spaceBetweenSystems;
      } while (currIndex < this.notations.length);

      // Force placeholder staff line(s) for drop cap sizing (removed after positioning)
      if (this.lines.length < this.dropCapLines) {
        while (this.lines.length < this.dropCapLines) {
          var emptyLine = new ChantLine(this);
          emptyLine.buildFromChantNotationIndex(ctxt, this.notations.length, width);
          emptyLine.performLayout(ctxt);
          emptyLine.elementIndex = this.lines.length;
          emptyLine.isPlaceholder = true;
          this.lines.push(emptyLine);
          emptyLine.bounds.y = -emptyLine.bounds.y + y;
          y += emptyLine.bounds.height + spaceBetweenSystems;
        }
      }

      // Position the drop cap: pin visual top at dropCapTop so all letters
      // start at the same height regardless of glyph metrics.
      dcFirstLine = this.lines[0];
      dcLastLine =
        this.lines[Math.min(actualDropCapLines - 1, this.lines.length - 1)];
      this.dropCap.bounds.x = dcFirstLine.paddingLeft + this.dropCap.bounds.width / 2;
      this.dropCap.bounds.y = dropCapTop + this.dropCap.origin.y;

      // For chants shorter than the drop cap (placeholder lines): keep the
      // drop cap at its N-line position so the staff aligns with the top,
      // then remove the placeholder lines, expand the first real line upward
      // to contain the drop cap (and its annotation) and the last real line
      // downward. With one real line (a 2-line drop cap on a 1-line chant)
      // that is the same line; with more (a 3-line drop cap on a 2-line
      // chant) the lines after the first move down with it, and the drop
      // cap's bottom is measured against the last.
      if (this.lines.some(function (l) { return l.isPlaceholder; })) {
        var realLines = this.lines.filter(function (l) { return !l.isPlaceholder; });
        var realLine = realLines[0];
        var lastRealLine = realLines[realLines.length - 1];

        // Drop cap bounds.y is already set to the N-line baseline position.
        // The visual top of the drop cap is near the top of line 1's staff.
        var dcTopLocal = this.dropCap.bounds.y - this.dropCap.origin.y;

        // Move annotation above the drop cap
        if (this.annotation) {
          var annotationPadding =
            ctxt.staffInterval * ctxt.textStyles.annotation.padding;
          this.annotation.bounds.y =
            dcTopLocal - annotationPadding - this.annotation.bounds.height +
            this.annotation.origin.y;
        }

        // Determine the topmost element (annotation or drop cap)
        var topLocal = dcTopLocal;
        if (this.annotation) {
          var annotVisualTop =
            this.annotation.bounds.y - this.annotation.origin.y;
          if (annotVisualTop < topLocal) topLocal = annotVisualTop;
        }

        // Expand line bounds upward if content extends above current top;
        // every later line moves down by as much.
        var currentTopLocal = -realLine.origin.y;
        if (topLocal < currentTopLocal) {
          var extraAbove = currentTopLocal - topLocal;
          realLine.bounds.height += extraAbove;
          realLine.origin.y += extraAbove;
          for (var r = 0; r < realLines.length; r++)
            realLines[r].bounds.y += extraAbove;
        }

        // Expand the last real line downward if the drop cap extends below
        // its bottom. The drop cap is placed in line 1's coordinates.
        var dcBottomLocal =
          this.dropCap.bounds.y - (lastRealLine.bounds.y - realLine.bounds.y);
        var currentBottomLocal =
          lastRealLine.bounds.height - lastRealLine.origin.y;
        if (dcBottomLocal > currentBottomLocal) {
          lastRealLine.bounds.height += dcBottomLocal - currentBottomLocal;
        }

        // Remove placeholder lines and reset y for correct total bounds
        this.lines = realLines;
        y = lastRealLine.bounds.y + lastRealLine.bounds.height + spaceBetweenSystems;
      } else if (this.annotation) {
        // Reposition annotation just above the full-sized drop cap
        var dcTop = this.dropCap.bounds.y - this.dropCap.origin.y;
        var annotationPadding = ctxt.staffInterval * ctxt.textStyles.annotation.padding;
        this.annotation.bounds.y = dcTop - annotationPadding
            - this.annotation.bounds.height + this.annotation.origin.y;

        // Expand line 1 bounds upward if annotation extends above current top
        var annotVisualTop = this.annotation.bounds.y - this.annotation.origin.y;
        var firstLineTopLocal = -dcFirstLine.origin.y;
        if (annotVisualTop < firstLineTopLocal) {
          var extraAbove = firstLineTopLocal - annotVisualTop;
          dcFirstLine.bounds.height += extraAbove;
          dcFirstLine.origin.y += extraAbove;
          dcFirstLine.bounds.y += extraAbove;
          y += extraAbove;
        }
      }
    }

    // Last, once the drop cap picture and the first line are where they
    // will be drawn (the block above moves both after its lines are built).
    if (wrapStates) {
      y = this.layoutLinesBesideDropCapArt(
        ctxt,
        width,
        wrapStates,
        y,
        spaceBetweenSystems,
        externalWrap
      );
    }

    // A grown drop cap was sized against the lines of the first pass, and
    // the lines built again around the wider letter can be shorter, so its
    // bottom can pass the svg its lines are drawn in together
    // (createSvgNodeForEachLine: each line's height and 1.5 staff intervals),
    // which clips it. Then the last line it spans grows by as much, and every
    // later line moves down with it.
    if (this.isDropCapGrown() && this.dropCapLines > 1 && this.lines.length >= 2) {
      // A line's bounds.y is where its origin is drawn (its svg translate),
      // and the drop cap is placed in the first line's coordinates.
      var dcBottom =
        this.lines[0].bounds.y +
        (this.dropCap.bounds.y - this.dropCap.origin.y) +
        this.dropCap.bounds.height;
      var spanEnd = Math.min(this.dropCapLines, this.lines.length) - 1;
      var room = 0;
      for (var spanned = 0; spanned <= spanEnd; spanned++)
        room += this.lines[spanned].bounds.height + ctxt.staffInterval * 1.5;
      var overrun = dcBottom - room;
      if (overrun > 0) {
        this.lines[spanEnd].bounds.height += overrun;
        for (var after = spanEnd + 1; after < this.lines.length; after++)
          this.lines[after].bounds.y += overrun;
        y += overrun;
      }
    }

    // When dropCapLines > 1, use inline font-size on the drop cap to prevent
    // CSS cascade issues (all SVGs share the same .dropCap CSS selector).
    if (this.dropCapLines > 1 && this.dropCap && !(this.dropCap instanceof DropCapImage)) {
      this.dropCap.overrideFontSize = ctxt.textStyles.dropCap.size;
    }

    var firstLine = this.lines[0];

    this.bounds.x = 0;
    this.bounds.y = 0;
    this.bounds.width = firstLine.bounds.width;
    this.bounds.height = y - spaceBetweenSystems;

    this.pages = [this];

    if (this.selection) {
      this.updateSelection(this.selection);
    }

    if (finishedCallback) finishedCallback(this);
  }

  // A drop cap asked to span more lines than at its smallest
  // (dropCapSmallLines), which layoutChantLines keeps within half a line's
  // width and below which it grows the score.
  isDropCapGrown() {
    return (
      !!this.dropCap &&
      typeof this.dropCapSmallLines === "number" &&
      this.dropCapLines > Math.max(1, this.dropCapSmallLines)
    );
  }

  // What building a line reads from the context and leaves changed: the
  // clef in force, and a brace left open by the line before.
  lineBuildState(ctxt, notationIndex) {
    var brace = ctxt.lastStartBrace;
    return {
      notationIndex: notationIndex,
      activeClef: ctxt.activeClef,
      lastStartBrace: brace,
      lastStartBraceNote: brace ? brace.note : null
    };
  }

  // Puts the context back as it was before a line was built, to build that
  // line again.
  restoreLineBuildState(ctxt, state) {
    ctxt.activeClef = state.activeClef;
    if (state.lastStartBrace) {
      state.lastStartBrace.note = state.lastStartBraceNote;
      ctxt.lastStartBrace = state.lastStartBrace;
    } else {
      delete ctxt.lastStartBrace;
    }
  }

  // externalWrapSegments as two lists of usable segments (four finite
  // numbers naming a line that goes some way up or down), or null where
  // neither list has one.
  usableExternalWrapSegments() {
    var given = this.externalWrapSegments;
    if (!given) return null;
    var usable = (list) =>
      (Array.isArray(list) ? list : []).filter((segment) => {
        if (!segment) return false;
        var ends = [segment.x1, segment.y1, segment.x2, segment.y2];
        for (var i = 0; i < ends.length; i++) {
          if (typeof ends[i] !== "number" || !isFinite(ends[i])) return false;
        }
        return segment.y1 !== segment.y2;
      });
    var fromTop = usable(given.fromTop);
    var fromBottom = usable(given.fromBottom);
    if (!fromTop.length && !fromBottom.length) return null;
    return { fromTop: fromTop, fromBottom: fromBottom };
  }

  // The rightmost x that `segments` reach between `top` and `bottom` (the
  // rule of DropCapImage.getWrapIndent, with no padding: a segment from
  // outside carries its own); 0 where none passes through the band, and
  // where they lie left of x 0 there.
  static wrapSegmentsReach(segments, top, bottom) {
    var reach = 0;
    for (var i = 0; i < segments.length; i++) {
      var s = segments[i];
      var upper = s.y1 < s.y2 ? [s.x1, s.y1] : [s.x2, s.y2];
      var lower = s.y1 < s.y2 ? [s.x2, s.y2] : [s.x1, s.y1];
      var from = Math.max(top, upper[1]);
      var to = Math.min(bottom, lower[1]);
      if (!(to > from)) continue;
      var xAt = (y) =>
        upper[0] +
        ((lower[0] - upper[0]) * (y - upper[1])) / (lower[1] - upper[1]);
      reach = Math.max(reach, xAt(from), xAt(to));
    }
    return reach;
  }

  // Whether any of `segments` passes through the band in height, wherever
  // it lies across.
  static wrapSegmentsPass(segments, top, bottom) {
    for (var i = 0; i < segments.length; i++) {
      var s = segments[i];
      var from = Math.max(top, Math.min(s.y1, s.y2));
      var to = Math.min(bottom, Math.max(s.y1, s.y2));
      if (to > from) return true;
    }
    return false;
  }

  // A drop cap picture's wrap lines (DropCapImage.wrapBelow): a line below
  // the rows the picture's box spans, which the wrap line passes, starts to
  // the right of it, clear of the art that hangs out of the box there.
  //
  // The lines are laid out by now, and the picture and the first line are
  // where they will be drawn. From the first line that needs an indent on,
  // the lines are built again: that one with its indent, and those after it
  // because their notes are no longer the same. A line is built with no
  // indent, then with the one its own band asks for, and once more if the
  // indented line came out taller and the wrap line asks for more there (it
  // can only ask for more: fewer notes fit, never more). A score with no
  // such line is left exactly as it was laid out.
  //
  // Wrap segments from outside the score (`external`, as
  // usableExternalWrapSegments gives them) indent a line in the same way,
  // and a line takes the larger of what each asks for. They are read
  // against the lines as they are DRAWN, one svg under the other
  // (createSvgNodeForEachLine), which is how a page that measured them saw
  // the score. The rows beside the score's own drop cap ignore them (the
  // drop cap would have to move with its rows); a score with no drop cap
  // has no such rows, and its first line is indented like any other.
  //
  // Segments measured from the TOP ask line by line, as the wrap line does.
  // Segments measured from the BOTTOM cannot: indenting a line can add a
  // line, and every line then lies somewhere else above the bottom. So the
  // score is laid out without them; from the first line one of them passes
  // in height, every line to the end is built again, indented by the
  // rightmost x any of them reaches. However many lines that makes, the
  // lines above it are as they were and as tall as they were, so the
  // segments still lie within the indented lines -- unless those came out
  // shorter than before, which is looked for and answered by starting one
  // line higher (twice at most).
  //
  // `states` holds the lineBuildState of each line in this.lines, and `y`
  // where the next line would go; returns `y` for the lines as they now are.
  layoutLinesBesideDropCapArt(
    ctxt,
    width,
    states,
    y,
    spaceBetweenSystems,
    external
  ) {
    var dropCap = this.dropCap;
    var ownWrap =
      dropCap instanceof DropCapImage && dropCap.wrapBelow ? dropCap : null;
    var fromTop = external ? external.fromTop : [];
    var fromBottom = external ? external.fromBottom : [];
    var firstLine = this.lines[0];
    var firstBelow = dropCap
      ? this.dropCapLines > 1
        ? this.dropCapLines
        : 1
      : 0;

    // What a line takes of the stack of svgs the lines are drawn as, and
    // where a line starts in that stack.
    var drawnHeightOf = (line) => line.bounds.height + ctxt.staffInterval * 1.5;
    var drawnTopOf = (index) => {
      var top = 0;
      for (var i = 0; i < index && i < this.lines.length; i++)
        top += drawnHeightOf(this.lines[i]);
      return top;
    };

    // The indent for a line whose top is at `top`: the picture is placed in
    // the first line's coordinates, whose origin is at that line's bounds.y.
    // `drawnTop` is the same top in the stack of svgs, for the segments from
    // outside, and `least` what the line is indented by whatever its band.
    // At most half the line's width, so a line keeps half for its notes
    // however far right the wrap line lies (a line indented past its own
    // width would draw its notes off the staff); where the wrap line asks
    // for more, the art lies over the rest of the line, as it does over a
    // line with no wrap line.
    var maxIndent = width > 0 ? width / 2 : Infinity;
    var indentFor = (line, top, drawnTop, least) => {
      var indent = least;
      if (ownWrap) {
        indent = Math.max(
          indent,
          ownWrap.getWrapIndent(
            top - firstLine.bounds.y,
            top - firstLine.bounds.y + line.bounds.height
          )
        );
      }
      if (fromTop.length) {
        indent = Math.max(
          indent,
          ChantScore.wrapSegmentsReach(
            fromTop,
            drawnTop,
            drawnTop + line.bounds.height
          )
        );
      }
      return Math.min(maxIndent, indent);
    };
    var topOf = (line) => line.bounds.y - line.origin.y;

    // Builds the lines again from line `start`: that one with `indent`, and
    // each one after it with `least`, or more where its own band asks.
    var rebuildFrom = (start, indent, least) => {
      // What the layout added to `y` beyond the lines themselves.
      var last = this.lines[this.lines.length - 1];
      var beyondLines =
        y - (topOf(last) + last.bounds.height + spaceBetweenSystems);

      var state = states[start];
      var drawnTop = drawnTopOf(start);
      y = topOf(this.lines[start]);
      this.lines.length = start;
      states.length = start;
      this.restoreLineBuildState(ctxt, state);

      var currIndex;
      do {
        var line;
        for (var builds = 1; ; builds++) {
          line = new ChantLine(this);
          line.buildFromChantNotationIndex(
            ctxt,
            state.notationIndex,
            width,
            indent
          );
          line.performLayout(ctxt);
          var needed = indentFor(line, y, drawnTop, least);
          if (!(needed > indent) || builds >= 3) break;
          indent = needed;
          this.restoreLineBuildState(ctxt, state);
        }
        currIndex = line.notationsStartIndex + line.numNotationsOnLine;
        line.elementIndex = this.lines.length;
        this.lines.push(line);
        states.push(state);
        line.bounds.y = -line.bounds.y + y;
        y += line.bounds.height + spaceBetweenSystems;
        drawnTop += drawnHeightOf(line);

        state = this.lineBuildState(ctxt, currIndex);
        indent = least;
      } while (currIndex < this.notations.length);

      y += beyondLines;
    };

    if (ownWrap || fromTop.length) {
      var start = firstBelow;
      var startDrawnTop = drawnTopOf(start);
      var indent = 0;
      for (; start < this.lines.length; start++) {
        indent = indentFor(
          this.lines[start],
          topOf(this.lines[start]),
          startDrawnTop,
          0
        );
        if (indent > 0) break;
        startDrawnTop += drawnHeightOf(this.lines[start]);
      }
      if (start < this.lines.length) rebuildFrom(start, indent, 0);
    }

    if (fromBottom.length) {
      var reach = 0;
      for (var i = 0; i < fromBottom.length; i++)
        reach = Math.max(reach, fromBottom[i].x1, fromBottom[i].x2);
      var least = Math.min(maxIndent, reach);
      var rebuiltFrom = Infinity;
      for (var round = 0; least > 0 && round < 3; round++) {
        // The segments, measured from the top of the lines as they now are.
        var height = drawnTopOf(this.lines.length);
        var fromHere = fromBottom.map((s) => ({
          x1: s.x1,
          y1: height - s.y1,
          x2: s.x2,
          y2: height - s.y2
        }));
        var first = firstBelow;
        var firstDrawnTop = drawnTopOf(first);
        for (; first < this.lines.length; first++) {
          var band = this.lines[first].bounds.height;
          if (
            ChantScore.wrapSegmentsPass(
              fromHere,
              firstDrawnTop,
              firstDrawnTop + band
            )
          )
            break;
          firstDrawnTop += drawnHeightOf(this.lines[first]);
        }
        if (first >= this.lines.length || first >= rebuiltFrom) break;
        rebuildFrom(
          first,
          indentFor(
            this.lines[first],
            topOf(this.lines[first]),
            firstDrawnTop,
            least
          ),
          least
        );
        rebuiltFrom = first;
      }
    }

    return y;
  }

  paginate(height) {
    if (!height) return;
    this.pages = [];
    let pageHeightOffset = 0,
      startLineIndex = 0;
    for (let i = 1; i < this.lines.length; ++i) {
      let line = this.lines[i];
      let pageHeight = line.bounds.bottom() - pageHeightOffset - line.origin.y;

      if (pageHeight > height) {
        // this line will be the first on the new page
        this.pages.push(this.copyLines(startLineIndex, i));
        startLineIndex = i;
        pageHeightOffset = line.bounds.y - line.origin.y;
        line.bounds.y = line.origin.y;
      } else {
        // not a new page yet...update the bounds:
        line.bounds.y -= pageHeightOffset;
      }
    }
    this.pages.push(this.copyLines(startLineIndex, this.lines.length));
  }

  draw(ctxt, scale = 1) {
    ctxt.setCanvasSize(this.bounds.width, this.bounds.height, scale);

    var canvasCtxt = ctxt.canvasCtxt;

    canvasCtxt.clearRect(0, 0, ctxt.canvas.width, ctxt.canvas.height);

    canvasCtxt.translate(this.bounds.x, this.bounds.y);

    if (this.titles) this.titles.draw(ctxt);

    for (var i = 0; i < this.lines.length; i++) this.lines[i].draw(ctxt);

    canvasCtxt.translate(-this.bounds.x, -this.bounds.y);
  }

  getSvgProps(ctxt, zoom) {
    let width =
        typeof zoom === "number"
          ? zoom * this.bounds.width
          : zoom
            ? undefined
            : this.bounds.width,
      height = zoom ? undefined : this.bounds.height;

    return {
      xmlns: QuickSvg.ns,
      "xmlns:xlink": QuickSvg.xlink,
      version: "1.1",
      class:
        "Exsurge ChantScore" + (ctxt.editable ? " EditableChantScore" : ""),
      width,
      height,
      viewBox: [0, 0, this.bounds.width, this.bounds.height].join(" ")
    };
  }

  createSvgNode(ctxt) {
    // create defs section
    var node = [ctxt.defsNode.cloneNode(true)];
    node[0].appendChild(ctxt.createStyleNode());

    if (this.titles) node.push(this.titles.createSvgNode(ctxt));

    for (var i = 0; i < this.lines.length; i++)
      node.push(this.lines[i].createSvgNode(ctxt));

    node = QuickSvg.createNode("g", {}, node);

    node = QuickSvg.createNode("svg", this.getSvgProps(ctxt), node);

    node.source = this;
    this.svg = node;

    return node;
  }

  createSvgTree(ctxt, zoom) {
    // create defs section
    var node = [
      QuickSvg.createSvgTree(
        "defs",
        {},
        ...ctxt.makeDefs.map((makeDef) => makeDef.makeSvgTree()),
        ctxt.createStyleTree()
      )
    ];

    if (this.titles) node.push(this.titles.createSvgTree(ctxt));

    for (var i = 0; i < this.lines.length; i++)
      node.push(this.lines[i].createSvgTree(ctxt));

    node = QuickSvg.createSvgTree("g", {}, ...node);
    let svgProps = this.getSvgProps(ctxt, zoom);
    svgProps.source = this;
    node = QuickSvg.createSvgTree("svg", svgProps, node);

    return node;
  }

  createSvg(ctxt) {
    var fragment = "";

    // create defs section
    for (var def in ctxt.defs)
      if (ctxt.defs.hasOwnProperty(def)) fragment += ctxt.defs[def];
    fragment += ctxt.createStyle();

    fragment = QuickSvg.createFragment("defs", {}, fragment);

    if (this.titles) fragment += this.titles.createSvgFragment(ctxt);

    for (var i = 0; i < this.lines.length; i++)
      fragment += this.lines[i].createSvgFragment(ctxt);

    fragment = QuickSvg.createFragment("g", {}, fragment);

    fragment = QuickSvg.createFragment("svg", this.getSvgProps(ctxt), fragment);

    return fragment;
  }

  createSvgNodeForEachLine(ctxt) {
    var node = [];
    var mergeCount =
      this.dropCapLines > 1 && this.dropCap && this.lines.length >= 2
        ? Math.min(this.dropCapLines, this.lines.length)
        : 0;

    var top = 0;

    if (mergeCount > 1) {
      // Merge first N lines into a single SVG for multi-line drop cap
      var mergedChildren = [ctxt.defsNode.cloneNode(true)];
      mergedChildren[0].appendChild(ctxt.createStyleNode());
      var mergedHeight = 0;
      for (var i = 0; i < mergeCount; i++) {
        mergedChildren.push(this.lines[i].createSvgNode(ctxt, 0));
        mergedHeight += this.lines[i].bounds.height + ctxt.staffInterval * 1.5;
      }
      node.push(
        QuickSvg.createNode(
          "svg",
          {
            xmlns: QuickSvg.ns,
            version: "1.1",
            class: "Exsurge ChantScore",
            width: this.bounds.width,
            height: mergedHeight,
            viewBox: [0, 0, this.bounds.width, mergedHeight].join(" ")
          },
          QuickSvg.createNode("g", {}, mergedChildren)
        )
      );
      top = mergedHeight;
    }

    // Remaining lines (or all lines if no merging)
    var startIdx = mergeCount > 1 ? mergeCount : 0;
    for (var i = startIdx; i < this.lines.length; i++) {
      var lineFragment = [
        ctxt.defsNode.cloneNode(true),
        this.lines[i].createSvgNode(ctxt, top)
      ];
      lineFragment[0].appendChild(ctxt.createStyleNode());
      var height = this.lines[i].bounds.height + ctxt.staffInterval * 1.5;
      lineFragment = QuickSvg.createNode("g", {}, lineFragment);
      lineFragment = QuickSvg.createNode(
        "svg",
        {
          xmlns: QuickSvg.ns,
          version: "1.1",
          class: "Exsurge ChantScore",
          width: this.bounds.width,
          height: height,
          viewBox: [0, 0, this.bounds.width, height].join(" ")
        },
        lineFragment
      );
      node.push(lineFragment);
      top += height;
    }
    return node;
  }

  createSvgForEachLine(ctxt) {
    var fragment = "",
      fragmentDefs = "";

    // create defs section
    for (var def in ctxt.defs)
      if (ctxt.defs.hasOwnProperty(def)) fragmentDefs += ctxt.defs[def];
    fragmentDefs += ctxt.createStyle();

    fragmentDefs = QuickSvg.createFragment("defs", {}, fragmentDefs);
    var mergeCount =
      this.dropCapLines > 1 && this.dropCap && this.lines.length >= 2
        ? Math.min(this.dropCapLines, this.lines.length)
        : 0;
    var top = 0;

    if (mergeCount > 1) {
      // Merge first N lines into a single SVG for multi-line drop cap
      var mergedInner = fragmentDefs;
      var mergedHeight = 0;
      for (var i = 0; i < mergeCount; i++) {
        mergedInner += this.lines[i].createSvgFragment(ctxt, 0);
        mergedHeight += this.lines[i].bounds.height + ctxt.staffInterval * 1.5;
      }
      mergedInner = QuickSvg.createFragment("g", {}, mergedInner);
      fragment += QuickSvg.createFragment(
        "svg",
        {
          xmlns: QuickSvg.ns,
          version: "1.1",
          "xmlns:xlink": QuickSvg.xlink,
          class: "Exsurge ChantScore",
          width: this.bounds.width,
          height: mergedHeight
        },
        mergedInner
      );
      top = mergedHeight;
    }

    // Remaining lines (or all lines if no merging)
    var startIdx = mergeCount > 1 ? mergeCount : 0;
    for (var i = startIdx; i < this.lines.length; i++) {
      var lineFragment =
        fragmentDefs + this.lines[i].createSvgFragment(ctxt, top);
      var height = this.lines[i].bounds.height + ctxt.staffInterval * 1.5;
      lineFragment = QuickSvg.createFragment("g", {}, lineFragment);
      lineFragment = QuickSvg.createFragment(
        "svg",
        {
          xmlns: QuickSvg.ns,
          version: "1.1",
          "xmlns:xlink": QuickSvg.xlink,
          class: "Exsurge ChantScore",
          width: this.bounds.width,
          height: height
        },
        lineFragment
      );
      fragment += lineFragment;
      top += height;
    }
    return fragment;
  }

  unserializeFromJson(data, ctxt) {
    this.autoColoring = data["auto-coloring"];

    if (data.annotation !== null && data.annotation !== "") {
      // create the annotation
      this.annotation = new Annotation(ctxt, data.annotation);
    } else this.annotation = null;

    var createDropCap = data["drop-cap"] === "auto" ? true : false;

    Gabc.parseChantNotations(data.notations, this, createDropCap);
  }

  serializeToJson() {
    var data = {};

    data["type"] = "score";
    data["auto-coloring"] = true;

    if (this.annotation !== null)
      data.annotation = this.annotation.unsanitizedText;
    else data.annotation = "";

    return data;
  }
}

export class ChantDocument {
  constructor() {
    var defaults = {
      layout: {
        units: "mm",
        "default-font": {
          "font-family": "Crimson",
          "font-size": 14
        },
        page: {
          width: 8.5,
          height: 11,
          "margin-left": 0,
          "margin-top": 0,
          "margin-right": 0,
          "margin-bottom": 0
        }
      },
      scores: []
    };

    // default layout
    this.copyLayout(this, defaults);

    this.scores = defaults.scores;
  }

  copyLayout(to, from) {
    to.layout = {
      units: from.layout.units,
      "default-font": {
        "font-family": from.layout["default-font"]["font-family"],
        "font-size": from.layout["default-font"]["font-size"]
      },
      page: {
        width: from.layout.page.width,
        height: from.layout.page.height,
        "margin-left": from.layout.page["margin-left"],
        "margin-top": from.layout.page["margin-top"],
        "margin-right": from.layout.page["margin-right"],
        "margin-bottom": from.layout.page["margin-bottom"]
      }
    };
  }

  unserializeFromJson(data) {
    this.copyLayout(this, data);

    this.scores = [];

    // read in the scores
    for (var i = 0; i < data.scores.length; i++) {
      var score = new ChantScore();

      score.unserializeFromJson(data.scores[i]);
      this.scores.push(score);
    }
  }

  serializeToJson() {
    var data = {};

    this.copyLayout(data, this);

    data.scores = [];

    // save scores...
    for (var i = 0; i < this.scores.length; i++)
      data.scores.push(this.scores[i].serializeToJson());

    return data;
  }
}
