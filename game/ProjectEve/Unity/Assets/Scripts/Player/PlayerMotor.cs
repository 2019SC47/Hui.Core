using ProjectEve.Gameplay.Combat;
using ProjectEve.Gameplay.Demo;
using UnityEngine;
using UnityEngine.InputSystem;

namespace ProjectEve.Gameplay.Player
{
    [RequireComponent(typeof(CharacterController))]
    public sealed class PlayerMotor : MonoBehaviour
    {
        [SerializeField] private Camera movementCamera;
        [SerializeField] private float moveSpeed = 5f;
        private CharacterController _controller;
        private PlayerCombat _combat;
        private Health _health;
        private float _verticalVelocity;
        private Vector3 _dodgeDirection;
        private Vector3 _velocity;
        private ProjectEve.Gameplay.Mods.PlayerDefinition _definition;
        public Vector3 MovementDirection { get; private set; }
        public float Speed => _velocity.magnitude;
        public float MoveSpeed => moveSpeed;
        public void SetMovementCamera(Camera camera) => movementCamera = camera;
        private void Awake()
        {
            _controller = GetComponent<CharacterController>(); _combat = GetComponent<PlayerCombat>(); _health = GetComponent<Health>();
            _definition = ProjectEve.Gameplay.Mods.PlayerDefinition.Read(); moveSpeed = _definition.moveSpeed;
            if (movementCamera == null) movementCamera = Camera.main;
        }
        private void Update()
        {
            if (!CaveDemoSession.CanPlay || (_health != null && _health.IsDead)) { _velocity = Vector3.zero; MovementDirection = Vector3.zero; return; }
            var keyboard = Keyboard.current;
            if (keyboard == null || movementCamera == null) return;
            var input = new Vector2((keyboard.dKey.isPressed ? 1f : 0f) - (keyboard.aKey.isPressed ? 1f : 0f), (keyboard.wKey.isPressed ? 1f : 0f) - (keyboard.sKey.isPressed ? 1f : 0f));
            var forward = Vector3.ProjectOnPlane(movementCamera.transform.forward, Vector3.up).normalized;
            var right = Vector3.ProjectOnPlane(movementCamera.transform.right, Vector3.up).normalized;
            MovementDirection = Vector3.ClampMagnitude(forward * input.y + right * input.x, 1f);
            var dodging = _combat != null && _combat.IsDodging;
            var attacking = _combat != null && _combat.IsAttacking;
            var target = MovementDirection * moveSpeed * (attacking ? 0.25f : 1f);
            _velocity = Vector3.MoveTowards(_velocity, target, (input.sqrMagnitude > 0 ? _definition.acceleration : _definition.braking) * Time.deltaTime);
            if (!dodging && !attacking)
            {
                if (DemoSettings.Current.mouseFacing) FaceMouse();
                else if (MovementDirection.sqrMagnitude > 0.001f) transform.rotation = Quaternion.RotateTowards(transform.rotation, Quaternion.LookRotation(MovementDirection), _definition.turnSpeed * Time.deltaTime);
            }
            var velocity = dodging ? _dodgeDirection * 12f : _velocity;
            if (_controller.isGrounded && _verticalVelocity < 0) _verticalVelocity = -2f;
            _verticalVelocity -= 25f * Time.deltaTime; velocity.y = _verticalVelocity;
            _controller.Move(velocity * Time.deltaTime);
        }
        public void BeginDodge() => _dodgeDirection = MovementDirection.sqrMagnitude > 0.01f ? MovementDirection.normalized : transform.forward;
        private void FaceMouse()
        {
            var mouse = Mouse.current;
            if (mouse == null || movementCamera == null) return;
            var ray = movementCamera.ScreenPointToRay(mouse.position.ReadValue());
            if (!new Plane(Vector3.up, transform.position).Raycast(ray, out var distance)) return;
            var direction = ray.GetPoint(distance) - transform.position; direction.y = 0;
            if (direction.sqrMagnitude > 0.001f) transform.rotation = Quaternion.RotateTowards(transform.rotation, Quaternion.LookRotation(direction), _definition.turnSpeed * Time.deltaTime);
        }
    }
}
