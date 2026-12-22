"""Cinematic Knowledge Base, Camera Intelligence, Lighting Presets, and RAG Retrieval."""

PRODUCTION_MODES = [
    {"id": "ai_cinematic_director", "code": "A", "name": "AI Cinematic Director", "description": "Convert any idea into a complete cinematic production plan."},
    {"id": "cinematographer", "code": "B", "name": "Cinematographer Mode", "description": "Focus on camera angles, lenses, movement, lighting, composition and visual depth."},
    {"id": "action_director", "code": "C", "name": "Action Director Mode", "description": "Design dynamic action sequences with anticipation, movement, impact, reaction and recovery."},
    {"id": "storyboard_studio", "code": "D", "name": "Storyboard Studio", "description": "Generate and edit visual storyboards and keyframes."},
    {"id": "reference_video_director", "code": "E", "name": "Reference Video Director", "description": "Analyze an uploaded reference video and apply its filmmaking techniques."},
    {"id": "motion_graphics", "code": "F", "name": "Motion Graphics Studio", "description": "Create animated typography, infographics, transitions and visual metaphors."},
    {"id": "reel_director", "code": "G", "name": "Reel Director", "description": "High-retention Instagram Reels, YouTube Shorts and vertical videos."},
    {"id": "documentary_director", "code": "H", "name": "Documentary Director", "description": "Cinematic educational and documentary videos with narration-driven visuals."},
    {"id": "advertisement_director", "code": "I", "name": "Advertisement Director", "description": "Premium product advertisements, brand films and commercial videos."},
    {"id": "mythology_historical", "code": "J", "name": "Mythology & Historical Director", "description": "Epic cinematic sequences with culturally grounded visual direction."},
    {"id": "virtual_camera_studio", "code": "K", "name": "Virtual Camera Studio", "description": "Interactively control cameras, lights, subjects and paths in 3D."},
    {"id": "ai_video_editor", "code": "L", "name": "AI Video Editor", "description": "Assemble, synchronize, animate and edit generated or uploaded media."},
    {"id": "prompt_engineering", "code": "M", "name": "Prompt Engineering Studio", "description": "Generate optimized model-specific prompts for AI image and video models."},
    {"id": "complete_production", "code": "N", "name": "Complete Production Mode", "description": "Run the entire production pipeline from initial idea to final export."},
]

SHOT_SIZES = [
    "Extreme wide shot", "Establishing shot", "Wide shot", "Full shot",
    "Medium wide shot", "Medium shot", "Medium close-up", "Close-up",
    "Extreme close-up", "Insert shot", "Detail shot", "Over-the-shoulder shot",
    "Point-of-view shot", "Two-shot", "Reaction shot",
]

CAMERA_ANGLES = [
    "Eye-level", "Low angle", "High angle", "Extreme low angle",
    "Bird's-eye view", "Worm's-eye view", "Dutch angle", "Overhead",
    "Isometric", "Aerial", "Ground-level", "Inverted composition",
    "Forced perspective", "Foreshortening",
]

CAMERA_MOVEMENTS = [
    "Dolly in", "Dolly out", "Push in", "Pull out", "Truck left", "Truck right",
    "Pan", "Tilt", "Pedestal", "Crane up", "Crane down", "Tracking shot",
    "Follow shot", "Leading shot", "Parallel tracking", "Arc shot",
    "180-degree orbit", "360-degree orbit", "Whip pan", "Handheld",
    "Steadicam", "FPV movement", "Dolly zoom", "Reveal shot",
    "Vertigo effect", "Parallax movement", "Locked-off camera",
    "Rack focus", "Motion-controlled camera",
]

LENS_LIBRARY = [
    {"focal": "14mm", "fov": 104, "effect": "Ultra-wide dramatic spatial exaggeration, immense architectural scale and dynamic foreshortening."},
    {"focal": "18mm", "fov": 90, "effect": "Expansive wide-angle environmental immersion; emphasizes depth between foreground and background."},
    {"focal": "24mm", "fov": 74, "effect": "Classic cinematic wide for dynamic action tracking while keeping spatial geography readable."},
    {"focal": "28mm", "fov": 65, "effect": "Natural wide perspective favored in documentary and kinetic handheld cinema."},
    {"focal": "35mm", "fov": 54, "effect": "Golden-standard storytelling lens; balances character presence with surrounding world context."},
    {"focal": "50mm", "fov": 40, "effect": "Human-eye natural perspective; honest emotional connection without optical distortion."},
    {"focal": "70mm", "fov": 29, "effect": "Subtle background compression ideal for medium close-ups and narrative isolation."},
    {"focal": "85mm", "fov": 24, "effect": "Portrait telephoto; creamy depth of field, intimate emotional focus and anticipation."},
    {"focal": "105mm", "fov": 19, "effect": "Compressed telephoto for dramatic reactions, silhouettes, and flattened urban layers."},
    {"focal": "135mm", "fov": 15, "effect": "Strong compression that pulls distant backgrounds close for tense voyeuristic intimacy."},
    {"focal": "Macro", "fov": 22, "effect": "Microscopic tactile detail — raindrops, fabric weave, iris contractions, mechanical triggers."},
    {"focal": "Anamorphic", "fov": 62, "effect": "Widescreen 2.39:1 horizontal bokeh, subtle organic flares, epic theatrical cinema feel."},
]

COMPOSITION_TECHNIQUES = [
    "Rule of thirds", "Golden ratio", "Leading lines", "Symmetry",
    "Negative space", "Frame within a frame", "Layered composition",
    "Center framing", "Dynamic diagonal composition", "Foreground obstruction",
    "Depth staging", "Visual hierarchy", "Silhouette composition",
]

ACTION_BEATS_TEMPLATE = [
    "Establishing context", "Anticipation", "Preparation", "Initiation",
    "Acceleration", "Main action", "Impact or contact", "Reaction",
    "Follow-through", "Recovery", "Emotional payoff",
]

LIGHTING_PRESETS = [
    {"id": "three_point", "name": "Three-point lighting", "temp": 5200, "contrast": 55, "key_color": "#FFF4E0", "fill_color": "#60A5FA", "rim_color": "#C084FC", "notes": "Balanced key, soft fill, crisp separation rim."},
    {"id": "rembrandt", "name": "Rembrandt lighting", "temp": 4400, "contrast": 78, "key_color": "#FDBA74", "fill_color": "#1E293B", "rim_color": "#38BDF8", "notes": "Dramatic triangle of light on shadow cheek for psychological depth."},
    {"id": "split", "name": "Split lighting", "temp": 4800, "contrast": 88, "key_color": "#F8FAFC", "fill_color": "#0F172A", "rim_color": "#6366F1", "notes": "Half-lit face conveying inner conflict or duality."},
    {"id": "butterfly", "name": "Butterfly lighting", "temp": 5600, "contrast": 48, "key_color": "#FFFFFF", "fill_color": "#CBD5E1", "rim_color": "#A78BFA", "notes": "High frontal key sculpting cheekbones for heroic/luxury portraits."},
    {"id": "backlighting", "name": "Backlighting", "temp": 3800, "contrast": 82, "key_color": "#F59E0B", "fill_color": "#1E1B4B", "rim_color": "#FDE68A", "notes": "Luminous edge halo creating awe and mysterious silhouette."},
    {"id": "rim", "name": "Rim lighting", "temp": 5000, "contrast": 76, "key_color": "#38BDF8", "fill_color": "#0F172A", "rim_color": "#F43F5E", "notes": "Razor-sharp edge separation against dark atmospheric depth."},
    {"id": "silhouette", "name": "Silhouette", "temp": 3400, "contrast": 96, "key_color": "#7C3AED", "fill_color": "#050608", "rim_color": "#FB923C", "notes": "Pure iconic shape readability against glowing sky or haze."},
    {"id": "low_key", "name": "Low-key", "temp": 4200, "contrast": 90, "key_color": "#93C5FD", "fill_color": "#090B10", "rim_color": "#A855F7", "notes": "Deep noir shadows with motivated pools of practical light."},
    {"id": "high_key", "name": "High-key", "temp": 5800, "contrast": 28, "key_color": "#FFFFFF", "fill_color": "#E2E8F0", "rim_color": "#93C5FD", "notes": "Bright, airy, low-shadow commercial optimism."},
    {"id": "golden_hour", "name": "Golden hour", "temp": 3200, "contrast": 64, "key_color": "#FB923C", "fill_color": "#4C1D95", "rim_color": "#FDE047", "notes": "Low warm directional sun with long poetic shadows and violet fill."},
    {"id": "blue_hour", "name": "Blue hour", "temp": 7600, "contrast": 68, "key_color": "#3B82F6", "fill_color": "#1E1B4B", "rim_color": "#F97316", "notes": "Deep twilight cyan sky contrasting against warm tungsten city windows."},
    {"id": "moonlight", "name": "Moonlight", "temp": 8200, "contrast": 80, "key_color": "#93C5FD", "fill_color": "#090D16", "rim_color": "#E0F2FE", "notes": "Cool silvery top-back key cutting through nocturnal mist."},
    {"id": "neon", "name": "Neon", "temp": 6400, "contrast": 85, "key_color": "#EC4899", "fill_color": "#06B6D4", "rim_color": "#8B5CF6", "notes": "Dual-tone magenta/cyan practical signage reflecting on wet surfaces."},
    {"id": "volumetric", "name": "Volumetric lighting", "temp": 4600, "contrast": 74, "key_color": "#FCD34D", "fill_color": "#1E293B", "rim_color": "#60A5FA", "notes": "Visible shafts of light slicing through atmospheric haze or rain."},
    {"id": "firelight", "name": "Firelight", "temp": 2400, "contrast": 84, "key_color": "#F97316", "fill_color": "#1C1917", "rim_color": "#EF4444", "notes": "Flickering warm amber under-light with deep smoky shadows."},
    {"id": "candlelight", "name": "Candlelight", "temp": 2100, "contrast": 86, "key_color": "#FBBF24", "fill_color": "#18181B", "rim_color": "#FB923C", "notes": "Intimate warm falloff with painterly shadow rolloff."},
    {"id": "studio_product", "name": "Studio product lighting", "temp": 5500, "contrast": 58, "key_color": "#F8FAFC", "fill_color": "#334155", "rim_color": "#38BDF8", "notes": "Precision softbox gradients hugging specular material contours."},
    {"id": "cinematic_natural", "name": "Cinematic natural lighting", "temp": 5000, "contrast": 62, "key_color": "#FEF3C7", "fill_color": "#334155", "rim_color": "#93C5FD", "notes": "Window-motivated soft directional light with authentic negative fill."},
]

DEFAULT_SPIDERVERSE_SETTINGS = {
    "enabled": True,
    "halftone_shading": 45,
    "cross_hatching": 35,
    "ink_outlines": 65,
    "chromatic_misregistration": 30,
    "graphic_speed_lines": 55,
    "impact_frames": 70,
    "motion_streaks": 50,
    "frame_stepping_twos": True,
    "camera_smooth_decoupled": True,
    "animated_line_boil": 25,
    "smear_frames": 40,
    "screen_tone_textures": 35,
    "comic_panel_transitions": True,
    "freeze_frame_callouts": True,
    "note": "Character cadence stepped on 2s (12fps feel) while camera remains smooth 24fps.",
}

BUILTIN_KNOWLEDGE_BASE = [
    {
        "category": "Visual psychology",
        "title": "Conveying Isolation & Vulnerability",
        "content": "Use negative space, wide framing (18mm-24mm), small subject scale within vast architecture, restricted cool color palette, slow locked or creeping camera movement, and sparse environmental ambience.",
        "tags": ["isolation", "loneliness", "scale", "negative space", "wide"],
    },
    {
        "category": "Action choreography",
        "title": "Kinetic Excitement & Readable Impact",
        "content": "Combine dynamic diagonals, clear 4-6 frame anticipation before launch, accelerating tracking movement, controlled speed ramps at apex, single-frame graphic impact flashes, and rhythmic sound-cut synchronization.",
        "tags": ["excitement", "action", "superhero", "impact", "speed ramp"],
    },
    {
        "category": "Cinematography",
        "title": "Motivated Camera Movement & The 180-Degree Rule",
        "content": "Never move the camera without narrative motivation. Push-ins signal realization or rising internal pressure; pull-outs reveal context or isolation. Maintain screen direction across cuts so action geography stays instantly readable.",
        "tags": ["camera", "continuity", "180 rule", "push-in", "motivation"],
    },
    {
        "category": "Lens selection",
        "title": "Focal Length vs Camera Distance",
        "content": "Perspective distortion is governed by camera distance, while focal length controls field of view and background compression. Use 14-24mm close to the subject for kinetic foreshortening; use 85-135mm for intimate emotional isolation.",
        "tags": ["lens", "focal length", "perspective", "85mm", "18mm"],
    },
    {
        "category": "Animation principles",
        "title": "Stepped Character Cadence on Smooth Cameras",
        "content": "In Spider-Verse-style animation, animating characters on twos (12fps) while keeping camera motion fluid at 24fps creates tactile graphic energy without motion sickness. Switch to ones during peak fluid mastery.",
        "tags": ["spider-verse", "animation", "twos", "stepping", "cadence"],
    },
    {
        "category": "Editing theory",
        "title": "Match Cuts, J-Cuts & Rhythmic Contrast",
        "content": "Contrast quiet sustained beats (2.5-4s) with rapid kinetic cuts (0.8-1.5s) at climax. Lead emotional turns with J-cuts (audio arrives 0.4s before picture) and connect disparate spaces with graphic match cuts.",
        "tags": ["editing", "match cut", "j-cut", "rhythm", "pacing"],
    },
    {
        "category": "Sound design",
        "title": "Intentional Silence Before Impact",
        "content": "Drop environmental ambience to near-silence or a single heartbeat 0.5 seconds before a major superpower trigger or collision. The acoustic vacuum multiplies perceived impact loudness by 3x.",
        "tags": ["sound", "silence", "impact", "heartbeat", "sub-bass"],
    },
    {
        "category": "Audience retention",
        "title": "First-Frame Hook & Pattern Interrupts",
        "content": "Open mid-tension or with a visually arresting curiosity gap within the first 1.5 seconds. Introduce a deliberate visual/framing shift every 4-6 seconds to prevent visual habituation while keeping story logic intact.",
        "tags": ["retention", "hook", "reels", "shorts", "pattern interrupt"],
    },
    {
        "category": "Lighting",
        "title": "Emotional Color Contrast (Warm vs Cool)",
        "content": "Separate foreground characters from deep backgrounds using complementary color temperatures—e.g. cool twilight cyan/indigo atmosphere with warm amber practical highlights and crisp rim light.",
        "tags": ["lighting", "color theory", "rim light", "dusk", "contrast"],
    },
    {
        "category": "Storytelling",
        "title": "Show Don't Tell Visual Metaphors",
        "content": "Replace literal stock-style narration visuals with visual metaphors: frozen raindrops for time control, shattering glass reflections for fractured identity, rising embers for rebirth.",
        "tags": ["metaphor", "storytelling", "documentary", "narration", "time"],
    },
]


def retrieve_relevant_principles(prompt: str, emotion: str = "", top_k: int = 4) -> list[dict]:
    """Lightweight RAG keyword/semantic scorer over the cinematic knowledge base."""
    query_tokens = set(f"{prompt} {emotion}".lower().replace("-", " ").split())
    scored = []
    for entry in BUILTIN_KNOWLEDGE_BASE:
        haystack = f"{entry['category']} {entry['title']} {entry['content']} {' '.join(entry['tags'])}".lower()
        score = sum(2 for t in entry["tags"] if t in query_tokens or any(qt in t for qt in query_tokens if len(qt) > 3))
        score += sum(1 for qt in query_tokens if len(qt) > 3 and qt in haystack)
        scored.append((score, entry))
    scored.sort(key=lambda item: item[0], reverse=True)
    return [item[1] for item in scored[:top_k]]
