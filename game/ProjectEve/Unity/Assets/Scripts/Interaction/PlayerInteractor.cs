using UnityEngine;
using UnityEngine.InputSystem;
using ProjectEve.Gameplay.Demo;

namespace ProjectEve.Gameplay.Interaction
{
    public sealed class PlayerInteractor : MonoBehaviour
    {
        [SerializeField] private float interactionRadius = 2f;
        [SerializeField] private LayerMask interactionMask = ~0;

        private readonly Collider[] _results = new Collider[16];
        public string CurrentPrompt { get; private set; }

        private void Update()
        {
            CurrentPrompt = null;
            if (!CaveDemoSession.CanPlay) return;
            if (CaveDemoSession.Instance != null && CaveDemoSession.Instance.DialogueInputBlocked) return;
            var interactable = FindClosestInteractable();
            CurrentPrompt = interactable?.Prompt;
            var keyboard = Keyboard.current;
            if (keyboard == null || !keyboard.fKey.wasPressedThisFrame)
            {
                return;
            }

            interactable?.Interact(gameObject);
        }

        private IInteractable FindClosestInteractable()
        {
            var count = Physics.OverlapSphereNonAlloc(
                transform.position,
                interactionRadius,
                _results,
                interactionMask,
                QueryTriggerInteraction.Collide);

            IInteractable closest = null;
            var closestDistance = float.MaxValue;

            for (var index = 0; index < count; index++)
            {
                var collider = _results[index];
                var interactable = collider.GetComponentInParent<IInteractable>();
                if (interactable == null)
                {
                    continue;
                }

                var distance = (collider.ClosestPoint(transform.position) - transform.position).sqrMagnitude;
                if (distance >= closestDistance)
                {
                    continue;
                }

                closest = interactable;
                closestDistance = distance;
            }

            return closest;
        }
    }
}
