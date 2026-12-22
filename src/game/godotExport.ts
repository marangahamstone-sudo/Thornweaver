export interface GodotScriptFile {
  filename: string;
  title: string;
  description: string;
  code: string;
}

export const GODOT_EXPORT_FILES: GodotScriptFile[] = [
  {
    filename: 'player_controller.gd',
    title: 'Lyra Acrobatic Controller (CharacterBody2D)',
    description:
      'Godot 4 desktop controller with keyboard + mouse aiming, coyote time, jump buffering, diagonal pogo dive, gossamer dash, and thread harpoon.',
    code: `extends CharacterBody2D
class_name ThornweaverPlayer

@export var move_speed: float = 365.0
@export var gravity: float = 1680.0
@export var jump_velocity: float = -635.0
@export var pogo_bounce_velocity: float = -615.0
@export var dash_speed: float = 880.0
@export var harpoon_range: float = 440.0

var facing: int = 1
var coyote_timer: float = 0.0
var jump_buffer: float = 0.0
var dash_timer: float = 0.0
var dash_cooldown: float = 0.0
var can_air_dash: bool = true
var silk: float = 60.0
var max_silk: float = 100.0
var masks: int = 5
var resonance_timer: float = 0.0

@onready var needle_hitbox: Area2D = $NeedlePivot/NeedleHitbox
@onready var needle_pivot: Node2D = $NeedlePivot
@onready var harpoon_ray: RayCast2D = $HarpoonRay

func _ready() -> void:
\tWakeResonanceBus.wake_word_triggered.connect(_on_wake_resonance)

func _physics_process(delta: float) -> void:
\tcoyote_timer = 0.11 if is_on_floor() else max(0.0, coyote_timer - delta)
\tjump_buffer = 0.12 if Input.is_action_just_pressed("jump") else max(0.0, jump_buffer - delta)
\tdash_cooldown = max(0.0, dash_cooldown - delta)
\tresonance_timer = max(0.0, resonance_timer - delta)

\tif is_on_floor():
\t\tcan_air_dash = true

\t# Horizontal movement (A/D or Left/Right)
\tvar dir := Input.get_axis("move_left", "move_right")
\tif dir != 0.0 and dash_timer <= 0.0:
\t\tfacing = int(sign(dir))

\tif dash_timer > 0.0:
\t\tdash_timer -= delta
\t\tvelocity = Vector2(facing * dash_speed, 0.0)
\telse:
\t\tvelocity.x = move_toward(velocity.x, dir * move_speed, 2800.0 * delta)
\t\tvelocity.y = min(840.0, velocity.y + gravity * delta)

\t# Coyote + Buffered Jump + Variable Jump Height
\tif jump_buffer > 0.0 and coyote_timer > 0.0:
\t\tvelocity.y = jump_velocity
\t\tjump_buffer = 0.0
\t\tcoyote_timer = 0.0
\telif Input.is_action_just_released("jump") and velocity.y < 0.0:
\t\tvelocity.y *= 0.45

\t# Gossamer Dash (Shift)
\tif Input.is_action_just_pressed("dash") and dash_cooldown <= 0.0 and (is_on_floor() or can_air_dash):
\t\tdash_timer = 0.16
\t\tdash_cooldown = 0.34
\t\tif not is_on_floor():
\t\t\tcan_air_dash = false

\t# Mouse-aimed or directional Needle Slash + Diagonal Pogo Dive
\tif Input.is_action_just_pressed("slash"):
\t\t_perform_needle_slash()

\t# Thread Harpoon (Right Mouse / K)
\tif Input.is_action_just_pressed("harpoon"):
\t\t_fire_harpoon()

\tmove_and_slide()

func _perform_needle_slash() -> void:
\tvar mouse_dir := (get_global_mouse_position() - global_position).normalized()
\tvar is_pogo := (not is_on_floor()) and (Input.is_action_pressed("move_down") or mouse_dir.y > 0.45)
\tif is_pogo:
\t\tneedle_pivot.rotation = PI * 0.25 if facing > 0 else PI * 0.75
\telse:
\t\tneedle_pivot.rotation = mouse_dir.angle()

\tfor body in needle_hitbox.get_overlapping_bodies():
\t\tif body.has_method("take_needle_hit"):
\t\t\tbody.take_needle_hit(24 if is_pogo else 18, facing)
\t\t\tsilk = min(max_silk, silk + 14.0)
\t\t\tif is_pogo:
\t\t\t\tvelocity.y = pogo_bounce_velocity
\t\t\t\tcan_air_dash = true

func _fire_harpoon() -> void:
\tvar aim := (get_global_mouse_position() - global_position).normalized()
\tharpoon_ray.target_position = aim * harpoon_range
\tharpoon_ray.force_raycast_update()
\tif harpoon_ray.is_colliding():
\t\tvar hit_pos := harpoon_ray.get_collision_point()
\t\tvelocity = (hit_pos - global_position).normalized() * 1180.0

func _on_wake_resonance(_word: String) -> void:
\tif silk >= 35.0:
\t\tsilk -= 35.0
\t\tresonance_timer = 6.5
\t\tcan_air_dash = true
`,
  },
  {
    filename: 'wake_word_resonance.gd',
    title: 'Wake-Word Resonance Autoload (WakeResonanceBus)',
    description:
      'Godot 4 Autoload combining keyboard hotkey [Q] and live desktop microphone / local keyword-spotting bridge to awaken spectral silk bridges and choir bells.',
    code: `extends Node
# Register as Autoload singleton named "WakeResonanceBus"

signal wake_word_triggered(word: String)
signal resonance_ended

@export var wake_words: PackedStringArray = ["awaken", "weave", "silk", "chime"]
@export var resonance_duration: float = 6.5

var is_resonant: bool = false
var _timer: float = 0.0
var _mic_capture: AudioEffectCapture

func _ready() -> void:
\t# Optional: attach AudioEffectCapture on a "MicInput" bus for energy/Vosk/Whisper spotting
\tvar bus_idx := AudioServer.get_bus_index("MicInput")
\tif bus_idx != -1 and AudioServer.get_bus_effect_count(bus_idx) > 0:
\t\t_mic_capture = AudioServer.get_bus_effect(bus_idx, 0) as AudioEffectCapture

func _process(delta: float) -> void:
\tif Input.is_action_just_pressed("wake_word"):
\t\ttrigger_wake_word("awaken")

\tif is_resonant:
\t\t_timer -= delta
\t\tif _timer <= 0.0:
\t\t\tis_resonant = false
\t\t\tresonance_ended.emit()

func submit_recognized_transcript(transcript: String) -> void:
\tvar clean := transcript.to_lower().strip_edges()
\tfor word in wake_words:
\t\tif clean.contains(word):
\t\t\ttrigger_wake_word(word)
\t\t\treturn

func trigger_wake_word(word: String) -> void:
\tis_resonant = true
\t_timer = resonance_duration
\twake_word_triggered.emit(word)
\t# Spectral Silk Bridges & Choir Bells listen to WakeResonanceBus.wake_word_triggered
`,
  },
  {
    filename: 'enemy_ai.gd',
    title: 'Choir Sentinel & Spectral Bridge Script',
    description:
      'Telegraphed enemy state machine (Patrol -> Telegraph -> Attack -> Recover) with hitstop-friendly damage reactions.',
    code: `extends CharacterBody2D
class_name ThornweaverEnemy

enum State { PATROL, TELEGRAPH, ATTACK, RECOVER, DYING }

@export var max_hp: int = 85
@export var move_speed: float = 110.0
@export var charge_speed: float = 460.0

var hp: int
var state: State = State.PATROL
var state_timer: float = 0.0
var facing: int = -1
var player_ref: Node2D

func _ready() -> void:
\thp = max_hp
\tplayer_ref = get_tree().get_first_node_in_group("player")

func _physics_process(delta: float) -> void:
\tif state == State.DYING:
\t\tvelocity.y += 1400.0 * delta
\t\tmove_and_slide()
\t\treturn

\tstate_timer = max(0.0, state_timer - delta)
\tmatch state:
\t\tState.PATROL:
\t\t\tvelocity.x = facing * move_speed
\t\t\tif player_ref and global_position.distance_to(player_ref.global_position) < 280.0:
\t\t\t\tfacing = 1 if player_ref.global_position.x > global_position.x else -1
\t\t\t\tstate = State.TELEGRAPH
\t\t\t\tstate_timer = 0.45
\t\t\t\tvelocity.x = 0.0
\t\tState.TELEGRAPH:
\t\t\tif state_timer <= 0.0:
\t\t\t\tstate = State.ATTACK
\t\t\t\tstate_timer = 0.42
\t\tState.ATTACK:
\t\t\tvelocity.x = facing * charge_speed
\t\t\tif state_timer <= 0.0:
\t\t\t\tstate = State.RECOVER
\t\t\t\tstate_timer = 0.6
\t\tState.RECOVER:
\t\t\tvelocity.x = move_toward(velocity.x, 0.0, 900.0 * delta)
\t\t\tif state_timer <= 0.0:
\t\t\t\tstate = State.PATROL

\tvelocity.y += 1600.0 * delta
\tmove_and_slide()

func take_needle_hit(damage: int, knock_dir: int) -> void:
\thp -= damage
\tvelocity = Vector2(knock_dir * 220.0, -140.0)
\tif hp <= 0:
\t\tstate = State.DYING
\t\tawait get_tree().create_timer(0.38).timeout
\t\tqueue_free()
`,
  },
];
