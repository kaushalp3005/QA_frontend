/**
 * Tube light Monitoring Record — CFPLA.C4.F.69 (W202 only).
 *
 * The issued sheet's fixed layout: one block per location, one line per
 * description with the tube-light numbers it covers. Copied from
 * docs/69) CFPLA.C4.F.69  Tube light Monitoring Record.docx exactly as printed
 * (spellings and number ranges included). A new record starts from this list;
 * a saved record keeps its own copy of the rows, so changing this list never
 * alters old records.
 */

export const TUBE_LIGHT_DOC = {
  title: "Tube light Monitoring Record",
  docNo: "CFPLA.C4.F.69",
  issueDate: "01/11/2017",
  issueNo: "04",
  revDate: "09/09/2025",
  revNo: "03",
  preparedBy: "FST",
  approvedBy: "FSTL",
} as const;

export interface TubeLightLocation {
  location: string;
  /** [description, tube light numbers] */
  lines: [string, string][];
}

export const TUBE_LIGHT_LOCATIONS: TubeLightLocation[] = [
  {
    location: "Lower Basement",
    lines: [
      ["Fly Catcher", "01-03"],
      ["Green Passage", "04-07"],
      ["Fly Catcher", "08-10"],
      ["Green Passage", "11-13"],
      ["Processing Area", "14-23,27-32"],
      ["FG Area", "33-35,37-39"],
      ["Sorting Table", "26-25,40-45,36"],
      ["Exit", "46"],
    ],
  },
  {
    location: "Upper Basement",
    lines: [
      ["Staircase", "47"],
      ["Exit Door", "48"],
      ["Green Passage", "49-51, 55-60, 64-69"],
      ["Flycatcher -03", "52-54"],
      ["Flycatcher -04", "61-63"],
      ["Processing Area", "70-76"],
      ["RM Section", "77-82"],
      ["FG Section", "83-89"],
      ["Sorting Table", "90-101"],
    ],
  },
  {
    location: "Inward Outward",
    lines: [
      ["Flycatcher - 05", "102-104"],
      ["Passage area", "105-112, 390-398"],
      ["Back Lift area", "399-400"],
    ],
  },
  {
    location: "Service Floor",
    lines: [
      ["Passsage", "113-118,"],
      ["Lab Passage", "119"],
      ["Lab", "120-123"],
      ["Flycatcher", "124-126"],
      ["Office", "127-130"],
      ["Printing", "131-136"],
      ["NPD", "137-142"],
      ["Canteen", "143-148"],
      ["Flycatcher", "149-151"],
      ["Female Changing Room", "152"],
      ["Chemical Room", "153"],
    ],
  },
  {
    location: "First Floor",
    lines: [
      ["Green Passage", "154-158"],
      ["Exit LED Board", "159-160"],
      ["Flycatcher", "164-166"],
      ["Processing Area", "167-184"],
      ["Sarting Table", "185-190"],
      ["FG Area", "191-198"],
      ["Flycatcher", "199-201"],
    ],
  },
  {
    location: "First Floor Mezz",
    lines: [
      ["Green Passage", "202-207"],
      ["Flycatcher", "208-210, 214-216, 217-219"],
      ["Maintainance Room", "211-213"],
      ["Processing Area", "220-233"],
      ["Sorting Table", "234-244"],
      ["FG Area", "245-247"],
      ["Exit LED", "248-249"],
    ],
  },
  {
    location: "Second Floor",
    lines: [
      ["Green Passage", "250-253"],
      ["Flycatcher", "254-256, 257-259, 260-262, 284-286"],
      ["Kruger Machine Area", "263-265, 280"],
      ["Baking Oven Area", "266,267"],
      ["Enrobbing Section", "268-273"],
      ["FG Area", "274-278"],
      ["Washing Area", "279"],
      ["Chocolate Coating Section", "281-283"],
      ["Store room", "287"],
      ["Stair Case Passage", "288"],
    ],
  },
  {
    location: "Second Floor Mezzanine floor",
    lines: [
      ["Mixing Area/ Hopper", "289-291"],
      ["Storage area", "292-294"],
      ["RM Section", "295-297"],
      ["RM Section", "298-300"],
      ["RM Section/Rejection Section", "301-303"],
      ["Rejection Area (Beside Lift)", "304-35"],
      ["Back Lift Area", "306"],
      ["Green Passage", "307-313"],
      ["Paddle Mixing area", "314"],
      ["Sorting table", "315-316"],
      ["Flycatcher", "317-319, 320-322"],
    ],
  },
  {
    location: "Terrace Floor",
    lines: [
      ["Outside Green Passage", "323-326, 327-332"],
      ["Entry Of Processing (Roasting Area)", "333-334"],
      ["Roasting Area", "335-340"],
      ["Glass Tubelight", "341-344"],
      ["Packaging Material Section", "345"],
      ["Fumigation chamber", "346"],
      ["Fly Catcher - 22, Fly Catcher - 23", "409-411, 412-414"],
    ],
  },
  {
    location: "Entrance Staircase Passage",
    lines: [
      ["Staircase from Lower Basement to Office", "347-351"],
      ["Flykiller", "352-353"],
      ["Staircase from Office to Terrace", "354-362"],
    ],
  },
  {
    location: "Exit Staircase Passage",
    lines: [
      ["Staircase from Terrace to Ground Floor", "363-374"],
    ],
  },
  {
    location: "Ground Floor",
    lines: [
      ["Store Area", "376-378"],
      ["RM QC Room", "389"],
      ["Rm Inspection table", "385"],
      ["Passage area", "390-394"],
      ["Exit LED Board", "395"],
      ["Unloading Dock passage", "396-397"],
      ["LED", "398"],
      ["Backlift Area", "399, 400"],
    ],
  },
];
