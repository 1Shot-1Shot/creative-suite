// English is the source text; anything missing from the table simply stays in English.
export const hebrew = (localStorage.getItem('lang') ?? navigator.language).toLowerCase().match(/^(he|iw)/) !== null
document.documentElement.lang = hebrew ? 'he' : 'en'
export const textDir = hebrew ? 'rtl' : 'ltr'

const HE: Record<string, string> = {
  // home
  'New video': 'סרטון חדש', 'Pick videos and photos from your device': 'בחירת סרטונים ותמונות מהמכשיר', 'Edit a photo': 'עריכת תמונה',
  'Crop, filters, text and drawing': 'חיתוך, פילטרים, טקסט וציור', 'Continue video': 'המשך הסרטון', 'Continue photo': 'המשך התמונה',
  'Free. Everything stays on your device; nothing is uploaded.': 'חינם. הכול נשאר במכשיר שלך, שום דבר לא עולה לאינטרנט.',
  'Delete everything and start over': 'מחיקת הכול והתחלה מחדש', Home: 'מסך הבית', 'Photo and video editor': 'עורך תמונות וסרטונים',
  'Replace the current video? You can still undo it.': 'להתחיל סרטון חדש במקום הנוכחי? אפשר עדיין לבטל את הפעולה.',
  'Replace the current photo? You can still undo it.': 'להתחיל תמונה חדשה במקום הנוכחית? אפשר עדיין לבטל את הפעולה.',
  'Start a new project? The current one, including its media, will be deleted from this browser. This cannot be undone.': 'להתחיל מחדש? הפרויקט הנוכחי וכל המדיה שלו יימחקו מהדפדפן הזה. אי אפשר לבטל.',
  // general
  'Opening project…': 'פותח את הפרויקט…',
  Photo: 'תמונה', Video: 'וידאו', 'Photo Studio': 'תמונה', 'Video Timeline': 'וידאו', Undo: 'ביטול', Redo: 'ביצוע מחדש', Export: 'ייצוא', Panels: 'חלוניות', 'New project': 'פרויקט חדש',
  Saved: 'נשמר', 'Saving…': 'שומר…', 'Not saved': 'לא נשמר', Close: 'סגירה', Done: 'סיום', Cancel: 'ביטול', Delete: 'מחיקה', Edit: 'עריכה', Back: 'חזרה', Import: 'הוספת קבצים',
  'Importing…': 'מייבא…', left: 'נותרו', 'Drop to import': 'שחרור להוספה', 'Import media': 'הוספת מדיה', 'Project assets': 'המדיה שלי', Properties: 'מאפיינים', Effects: 'אפקטים', Layers: 'שכבות', History: 'היסטוריה', 'Audio mixer': 'מיקסר',
  'Drop images, video or audio here, or click to browse': 'גוררים לכאן תמונות, סרטונים או מוזיקה, או לוחצים לבחירה', 'Choose photos, videos or audio': 'בחירת תמונות, סרטונים או מוזיקה',
  'Tap to use.': 'הקשה מוסיפה לעריכה.', 'Double-click or drag to use.': 'לחיצה כפולה או גרירה לשימוש.', 'Your files stay on this device.': 'הקבצים נשארים במכשיר הזה.',
  // video
  Split: 'פיצול', Speed: 'מהירות', Volume: 'עוצמה', Filters: 'פילטרים', Adjust: 'כוונון', Transition: 'מעבר', 'Move & size': 'מיקום וגודל', Duplicate: 'שכפול', Overlay: 'שכבה מעל', 'To main': 'לראשי', Audio: 'מוזיקה', Text: 'טקסט',
  Ratio: 'יחס מסך', Sound: 'עוצמות', Media: 'מדיה', 'Add media': 'הוספת סרטון או תמונה', 'Add music': 'הוספת מוזיקה', Play: 'ניגון', Pause: 'השהיה', 'Speed %': 'מהירות %', Duration: 'אורך', sec: 'שניות', 'Volume %': 'עוצמה %', 'Fade in': 'כניסה הדרגתית', 'Fade out': 'יציאה הדרגתית',
  Motion: 'תנועה', 'Position X': 'מיקום X', 'Position Y': 'מיקום Y', 'Scale %': 'גודל %', Rotation: 'סיבוב', 'Opacity %': 'אטימות %', 'Transition in': 'מעבר כניסה', Type: 'סוג', Length: 'אורך', None: 'ללא', 'Cross dissolve': 'התמוססות', 'Dip to black': 'דרך שחור', 'Slide left': 'החלקה שמאלה', 'Slide right': 'החלקה ימינה',
  'Drag or pinch the picture to move and resize it.': 'אפשר גם לגרור ולצבוט ישר על התמונה.', 'Move the playhead onto a clip first': 'צריך קודם להזיז את הסמן אל קליפ', 'No free track here. Move the playhead and try again.': 'אין מקום פנוי כאן. כדאי להזיז את הסמן ולנסות שוב.', 'Move the playhead inside the clip to split it': 'כדי לפצל, הסמן צריך להיות בתוך הקליפ',
  'Select a clip on the timeline to edit it.': 'בחירת קליפ בציר הזמן תפתח כאן את האפשרויות.', 'Select a video or image clip to grade it.': 'צריך לבחור קליפ של וידאו או תמונה.', 'Add a video, image or sound from the project assets.': 'מוסיפים סרטון, תמונה או צליל כדי להתחיל.', 'Press and hold a clip to move it.': 'לחיצה ארוכה על קליפ מזיזה אותו.',
  'Move tool': 'כלי הזזה', 'Razor tool': 'כלי חיתוך', Snapping: 'הצמדה', 'Delete clip': 'מחיקת קליפ', 'Go to start': 'להתחלה', 'Go to end': 'לסוף', 'Previous frame': 'פריים קודם', 'Next frame': 'פריים הבא', 'Add text': 'הוספת טקסט', Zoom: 'זום',
  // effects
  Exposure: 'חשיפה', Brightness: 'בהירות', Contrast: 'ניגודיות', Saturation: 'רוויה', Hue: 'גוון', 'Gaussian blur': 'טשטוש', Sharpen: 'חידוד', Vignette: 'הצללת קצוות', 'Reset effects': 'איפוס אפקטים', Original: 'מקורי', Cinematic: 'קולנועי', Vivid: 'חי', 'B&W': 'שחור-לבן', Faded: 'דהוי', Noir: 'נואר', Dream: 'חלומי', Look: 'פילטר',
  'Select a layer to adjust it. An adjustment layer affects everything beneath it.': 'צריך לבחור שכבה. שכבת התאמה משפיעה על כל מה שמתחתיה.',
  // photo
  'Move / Transform': 'הזזה ושינוי גודל', Move: 'הזזה', 'Marquee select': 'בחירת מלבן', 'Lasso select': 'בחירה חופשית', Crop: 'חיתוך', Eyedropper: 'דגימת צבע', Brush: 'מברשת', Eraser: 'מחק', Rectangle: 'מלבן', Ellipse: 'עיגול', Shapes: 'צורות', Select: 'בחירה', 'Add photo': 'הוספת תמונה', 'Apply crop': 'אישור חיתוך', 'Drag over the area to keep, then press Enter.': 'מסמנים את האזור שרוצים להשאיר.',
  Size: 'גודל', Hardness: 'קשיות', Fill: 'מילוי', Clear: 'ניקוי', 'Crop to selection': 'חיתוך לבחירה', Deselect: 'ביטול בחירה', 'Fit to window': 'התאמה למסך', 'Zoom in': 'הגדלה', 'Zoom out': 'הקטנה', Position: 'מיקום', Canvas: 'קנבס', Font: 'גופן', 'Letter space': 'ריווח אותיות', 'Line height': 'גובה שורה', 'Drop shadow': 'צל', Softness: 'רכות', 'Offset X': 'היסט X', 'Offset Y': 'היסט Y', Outline: 'מסגרת', 'Outline width': 'עובי מסגרת', Corners: 'פינות', Opacity: 'אטימות', Italic: 'נטוי', 'Text color': 'צבע טקסט', 'Flip horizontal': 'היפוך אופקי', 'Flip vertical': 'היפוך אנכי',
  'New paint layer': 'שכבת ציור חדשה', 'New adjustment layer': 'שכבת התאמה חדשה', 'Delete layer': 'מחיקת שכבה', 'Move layer up': 'העלאת שכבה', 'Move layer down': 'הורדת שכבה', 'No layers yet. Place an image, or pick a tool and draw.': 'אין עדיין שכבות. מוסיפים תמונה או בוחרים כלי ומציירים.', 'Select a layer to edit its properties.': 'צריך לבחור שכבה כדי לערוך אותה.', 'This layer is locked. Unlock it to edit.': 'השכבה נעולה. צריך לפתוח אותה כדי לערוך.', 'Affects every layer beneath it. Set the amounts under Effects.': 'משפיעה על כל השכבות מתחתיה. העוצמות נמצאות באפקטים.', 'Open an image from the project assets, or pick a tool and start drawing.': 'מוסיפים תמונה, או בוחרים כלי ומתחילים לצייר.',
  'Select an image or paint layer first': 'צריך לבחור קודם שכבת תמונה או ציור', 'This layer is locked': 'השכבה נעולה', 'This layer is hidden': 'השכבה מוסתרת', 'Add an image first': 'צריך להוסיף קודם תמונה',
  // export
  'Export image': 'ייצוא תמונה', 'Export video': 'ייצוא סרטון', Format: 'פורמט', Quality: 'איכות', Resolution: 'רזולוציה', 'Frame rate': 'קצב פריימים', Encoder: 'מקודד', 'Automatic (fastest available)': 'אוטומטי (המהיר ביותר)', 'FFmpeg x264 (slower, works everywhere)': 'FFmpeg x264 (איטי, עובד בכל מקום)', 'Cancel export': 'ביטול הייצוא',
  'Rendered on this device; nothing is uploaded. Keep this page open until it finishes. The first export downloads the encoder (about 12 MB).': 'הסרטון נוצר במכשיר שלך ולא עולה לשום מקום. צריך להשאיר את הדף פתוח עד הסוף. בייצוא הראשון יורד המקודד (כ-12MB).',
  'Loading FFmpeg': 'טוען מקודד', 'Mixing audio': 'מערבב צליל', 'Writing MP4': 'כותב MP4', 'Rendering frame': 'מעבד פריים',
  'The video is ready and was saved to your downloads.': 'הסרטון מוכן ונשמר בהורדות.', 'Save to gallery or share': 'שמירה לגלריה או שיתוף', 'Sharing is not available in this browser. The video is in your downloads.': 'אי אפשר לשתף מהדפדפן הזה. הסרטון נמצא בהורדות.',
  // history
  'Restored project': 'פרויקט משוחזר', 'Add clip': 'הוספת קליפ', Razor: 'פיצול', 'Move clip': 'הזזת קליפ', 'Trim clip': 'קיצור קליפ', 'Ripple delete': 'מחיקה וסגירת רווח', 'Clip speed': 'מהירות קליפ', 'Clip volume': 'עוצמת קליפ', 'Clip duration': 'אורך קליפ', 'Frame shape': 'יחס מסך', 'Open image': 'פתיחת תמונה', 'Place image': 'הוספת תמונה', 'Edit text': 'עריכת טקסט', Scale: 'שינוי גודל', Rotate: 'סיבוב', 'New layer': 'שכבה חדשה', 'Add shape': 'הוספת צורה', Keyframe: 'נקודת מפתח', 'Add keyframe': 'הוספת נקודת מפתח', 'Remove keyframe': 'הסרת נקודת מפתח', 'Transition length': 'אורך מעבר', 'Text size': 'גודל טקסט',
}

/** Also handles "Label (Shortcut)" and "Label: detail". */
export function tr(s: string): string {
  if (!hebrew) return s
  if (HE[s]) return HE[s]
  const key = /^(.+?) (\(.+\))$/.exec(s)
  if (key && HE[key[1]]) return `${HE[key[1]]} ${key[2]}`
  const [a, b] = s.split(': ')
  return b && HE[a] ? `${HE[a]}: ${HE[b] ?? b}` : s
}

export function switchLanguage() {
  localStorage.setItem('lang', hebrew ? 'en' : 'he')
  location.reload()
}
