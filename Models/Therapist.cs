using System.ComponentModel.DataAnnotations;

namespace CalendarioAppuntamenti.Models
{
    public class Therapist
    {
        public int Id { get; set; }

        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(20)]
        public string Phone { get; set; } = string.Empty;

        public bool IsSuspended { get; set; } = false;

        public ICollection<Appointment> Appointments { get; set; } = new List<Appointment>();
    }
}
