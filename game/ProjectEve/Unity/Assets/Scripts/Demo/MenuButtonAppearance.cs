using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;
namespace ProjectEve.Gameplay.Demo
{
    public sealed class MenuButtonAppearance : MonoBehaviour, IPointerEnterHandler, IPointerExitHandler, ISelectHandler, IDeselectHandler
    {
        private Button _button;
        private Text _label;
        private Image _background;
        private bool _hovered, _selected;
        private bool _primary;
        public void Configure(Button button, Text label, bool primary)
        {
            _button = button; _label = label; _background = button.GetComponent<Image>(); _primary = primary;
            button.transition = Selectable.Transition.None; UpdateAppearance();
        }
        private void LateUpdate() => UpdateAppearance();
        public void UpdateAppearance()
        {
            if (_button == null) return;
            var enabled = _button.interactable;
            var active = enabled && (_hovered || _selected || _primary);
            _label.color = !enabled ? new Color(0.36f, 0.41f, 0.42f) : active ? new Color(0.9f, 0.79f, 0.54f) : new Color(0.88f, 0.9f, 0.87f);
            _background.color = active ? new Color(0.55f, 0.46f, 0.25f, 0.22f) : new Color(0.12f, 0.18f, 0.18f, enabled ? 0.16f : 0.06f);
        }
        public void OnPointerEnter(PointerEventData data) { _hovered = true; UpdateAppearance(); }
        public void OnPointerExit(PointerEventData data) { _hovered = false; UpdateAppearance(); }
        public void OnSelect(BaseEventData data) { _selected = true; UpdateAppearance(); }
        public void OnDeselect(BaseEventData data) { _selected = false; UpdateAppearance(); }
    }
}
