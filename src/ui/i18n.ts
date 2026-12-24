// English is the source text; anything missing from the table simply stays in English.
export const hebrew = (localStorage.getItem('lang') ?? navigator.language).toLowerCase().match(/^(he|iw)/) !== null
document.documentElement.lang = hebrew ? 'he' : 'en'
export const textDir = hebrew ? 'rtl' : 'ltr'

const HE: Record<string, string> = {
  // home
  'New video': 'סרטון חדש', 'Pick videos and photos from your device': 'בחירת סרטונים ותמונות מהמכשיר', 'Edit a photo': 'עריכת תמונה',
  'Crop, filters, text and drawing': 'חיתוך, פילטרים, טקסט וציור',
  'Free. Everything stays on your device; nothing is uploaded.': 'חינם. הכול נשאר במכשיר שלך, שום דבר לא עולה לאינטרנט.',
  Home: 'מסך הבית', 'Photo and video editor': 'עורך תמונות וסרטונים',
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
  'Move / Transform': 'הזזה ושינוי גודל', Move: 'הזזה', 'Marquee select': 'בחירת מלבן', 'Lasso select': 'בחירה חופשית', Crop: 'חיתוך', Eyedropper: 'דגימת צבע', Brush: 'מברשת', Eraser: 'מחק', Rectangle: 'מלבן', Ellipse: 'עיגול', Shapes: 'צורות', Select: 'בחירה', 'Add photo': 'הוספת תמונה', 'Apply crop': 'אישור חיתוך',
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
  // projects, extra tools and shortcuts
  'Stop recording': 'עצירת ההקלטה', 'Keyboard shortcuts': 'קיצורי מקלדת', 'This browser cannot record sound': 'הדפדפן הזה לא יכול להקליט קול', 'There is no free sound track here. The recording is waiting under Media.': 'אין כאן ערוץ קול פנוי. ההקלטה מחכה במדיה.', 'Allow the microphone for this site to record your voice': 'כדי להקליט צריך לאשר לאתר להשתמש במיקרופון',
  'No microphone was found': 'לא נמצא מיקרופון', 'The open project is not saved. Leave it and lose the changes?': 'הפרויקט הפתוח לא נשמר. לצאת ולאבד את השינויים?', 'Creative Suite is open in another tab. Work in this tab will not be saved.': 'האפליקציה פתוחה בלשונית אחרת. מה שעושים כאן לא יישמר.', 'Back to editing': 'חזרה לעריכה', 'My projects': 'הפרויקטים שלי',
  'Project name': 'שם הפרויקט', 'Delete this project and its media from this device? This cannot be undone.': 'למחוק מהמכשיר את הפרויקט הזה ואת המדיה שלו? אי אפשר לבטל.', 'Rename': 'שינוי שם', 'Everything is saved automatically': 'הכול נשמר אוטומטית', 'The project is saved in this browser, on this computer': 'הפרויקט נשמר בדפדפן הזה, במכשיר הזה',
  'Stickers': 'מדבקות', 'Sticker': 'מדבקה', 'Add sticker': 'הוספת מדבקה', 'Voice': 'הקלטת קול', 'Voice recording': 'הקלטת קול',
  'Record your voice': 'הקלטת קול', 'Animation': 'אנימציה', 'Entrance': 'כניסה', 'Exit': 'יציאה', 'Fade': 'הופעה הדרגתית',
  'Pop': 'קפיצה', 'Slide up': 'עלייה מלמטה', 'Background': 'רקע', 'Black': 'שחור', 'White': 'לבן',
  'Blurred picture': 'תמונה מטושטשת', 'Color': 'צבע', 'Fill frame': 'מילוי המסך', 'Fit frame': 'התאמה למסך', 'Mirror': 'היפוך מראה',
  'Auto enhance': 'שיפור אוטומטי', 'Apply to all clips': 'החלה על כל הקליפים', 'Apply to all': 'החלה על הכול', 'Applied to all the clips': 'הוחל על כל הקליפים', 'Crisp': 'חד',
  'Soft': 'רך', 'Night': 'לילה', 'Split at the playhead': 'פיצול בסמן', 'The text or overlay on this clip was deleted with it. Undo brings both back.': 'הטקסט או השכבה שעל הקליפ נמחקו איתו. ביטול מחזיר את שניהם.', 'Free': 'חופשי',
  'about': 'בערך', 'Text style': 'סגנון טקסט', 'Text outline': 'מסגרת לטקסט', 'Text background': 'רקע לטקסט', 'Plain': 'רגיל',
  'Yellow': 'צהוב', 'Dark box': 'רקע כהה', 'Light box': 'רקע בהיר', 'Red box': 'רקע אדום', 'Neon': 'ניאון',
  'Shadow': 'צל', 'Both': 'בכל מקום', 'Play or pause': 'ניגון או השהיה', 'One frame': 'פריים אחד', 'Move, razor, snapping': 'הזזה, חיתוך, הצמדה',
  'Brush and eraser': 'מברשת ומחק', 'Brush size': 'גודל מברשת', 'PNG (lossless, keeps transparency)': 'PNG (איכות מלאה, שומר שקיפות)', 'JPG (small, white background)': 'JPG (קובץ קטן, רקע לבן)', 'WebP (smallest, keeps transparency)': 'WebP (הכי קטן, שומר שקיפות)',
  'Reorder layers': 'שינוי סדר השכבות', 'Hide layer': 'הסתרת שכבה', 'Show layer': 'הצגת שכבה', 'Lock layer': 'נעילת שכבה', 'Unlock layer': 'פתיחת שכבה',
  'Duplicate layer': 'שכפול שכבה', 'Layer opacity': 'אטימות שכבה', 'Canvas size': 'גודל קנבס', 'Clear selection': 'ניקוי בחירה', 'Fill selection': 'מילוי בחירה',
  'Flip': 'היפוך', 'Font weight': 'עובי גופן', 'Align text': 'יישור טקסט', 'Track volume': 'עוצמת ערוץ', 'Mute track': 'השתקת ערוץ',
  'Solo track': 'ערוץ בודד', 'Track visibility': 'הצגת ערוץ', 'The image is too large to capture': 'התמונה גדולה מדי', 'Add this composition to the project assets, to use it in a video': 'הוספת התמונה הערוכה למדיה, לשימוש בסרטון',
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
