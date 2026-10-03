using ProjectEve.Gameplay.Demo;
using UnityEngine;

namespace ProjectEve.Gameplay.Combat
{
    [RequireComponent(typeof(Health), typeof(CharacterController))]
    public sealed class CaveEnemy : MonoBehaviour
    {
        [SerializeField] private Transform player;
        [SerializeField] private Renderer body;
        private Health _health;
        private Health _playerHealth;
        private CharacterController _controller;
        private float _windupUntil;
        private float _recoverUntil;
        private Vector3 _attackDirection;
        private Color _baseColor;
        private Material _bodyMaterial;
        private float _verticalVelocity;
        private ProjectEve.Gameplay.Mods.EnemyDefinition _definition;
        public bool IsWindingUp => _windupUntil > 0f;
        public void Configure(Transform target, Renderer visual) { player = target; body = visual; }
        private void Awake()
        {
            _health = GetComponent<Health>();
            _definition = ProjectEve.Gameplay.Mods.EnemyDefinition.Read(); _health.Configure(_definition.health);
            _controller = GetComponent<CharacterController>();
            _playerHealth = player.GetComponent<Health>();
            _bodyMaterial = body.material;
            _baseColor = _bodyMaterial.color;
            _health.Died += OnDied;
        }
        private void OnDestroy()
        {
            if (_health != null) _health.Died -= OnDied;
            if (_bodyMaterial != null) Destroy(_bodyMaterial);
        }
        private void OnDied()
        {
            var chapter = FindFirstObjectByType<ChapterOneArea>();
            if (chapter != null) chapter.NotifyDefeated(gameObject);
            else CaveDemoSession.Instance?.NotifyEnemyDefeated();
            gameObject.SetActive(false);
        }
        private void Update()
        {
            if (!CaveDemoSession.CanPlay || _health.IsDead || _playerHealth.IsDead) return;
            if (_controller.isGrounded && _verticalVelocity < 0f) _verticalVelocity = -2f;
            _verticalVelocity -= 25f * Time.deltaTime;
            _controller.Move(Vector3.up * (_verticalVelocity * Time.deltaTime));
            var direction = player.position - transform.position;
            direction.y = 0f;
            if (_windupUntil > 0f)
            {
                _bodyMaterial.color = Color.Lerp(_baseColor, new Color(1f, 0.35f, 0.1f), 0.8f);
                if (Time.time < _windupUntil) return;
                if (direction.magnitude <= 2.2f && Vector3.Angle(_attackDirection, direction) <= 55f
                    && (!Physics.Linecast(transform.position, player.position, out var hit, ~0, QueryTriggerInteraction.Ignore)
                        || hit.collider.GetComponentInParent<Health>() == _playerHealth))
                {
                    if (_playerHealth.TakeDamage(_definition.damage)) _playerHealth.GrantInvulnerability(0.5f);
                }
                _windupUntil = 0f;
                _recoverUntil = Time.time + _definition.recovery;
                _bodyMaterial.color = _baseColor;
                return;
            }
            if (Time.time < _recoverUntil || direction.magnitude > _definition.detectionRange) return;
            transform.rotation = Quaternion.LookRotation(direction.sqrMagnitude > 0.001f ? direction : transform.forward);
            if (direction.magnitude > 1.7f) _controller.Move(direction.normalized * (_definition.moveSpeed * Time.deltaTime));
            else
            {
                _attackDirection = direction.normalized;
                _windupUntil = Time.time + _definition.windup;
            }
        }
    }
}
