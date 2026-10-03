using NUnit.Framework;
using ProjectEve.Gameplay.Combat;
using UnityEngine;

namespace ProjectEve.Tests
{
    public sealed class HealthTests
    {
        private GameObject _actor;
        private Health _health;
        [SetUp]
        public void SetUp()
        {
            _actor = new GameObject("HealthTestActor");
            _health = _actor.AddComponent<Health>();
            _health.Configure(65f);
        }
        [TearDown] public void TearDown() => Object.DestroyImmediate(_actor);
        [Test]
        public void LethalDamageClampsHealthAndRaisesDeathOnlyOnce()
        {
            var deaths = 0;
            _health.Died += () => deaths++;
            Assert.That(_health.TakeDamage(100f), Is.True);
            Assert.That(_health.TakeDamage(10f), Is.False);
            Assert.That(_health.Current, Is.Zero);
            Assert.That(deaths, Is.EqualTo(1));
        }
        [Test]
        public void DodgeInvulnerabilityRejectsDamage()
        {
            _health.GrantInvulnerability(1f);
            Assert.That(_health.TakeDamage(15f), Is.False);
            Assert.That(_health.Current, Is.EqualTo(65f));
        }
        [TestCase(0f)]
        [TestCase(-5f)]
        public void NonPositiveDamageDoesNotHealOrHurt(float damage)
        {
            Assert.That(_health.TakeDamage(damage), Is.False);
            Assert.That(_health.Current, Is.EqualTo(65f));
        }
    }
}
