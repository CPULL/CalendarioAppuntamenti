using System.ComponentModel.DataAnnotations;

namespace CalendarioAppuntamenti.Models
{
    public class Specialist
    {
        public int Id { get; set; }

        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(50)]
        public string Tipo { get; set; } = string.Empty;

        [MaxLength(20)]
        public string Phone { get; set; } = string.Empty;

        // Index into the 8 predefined pastel colors (0–7)
        public int ColorIndex { get; set; } = 0;

        // Default appointment start time (e.g. 09:00)
        public TimeOnly DefaultStartTime { get; set; } = new TimeOnly(9, 0);

        // Default appointment end time (e.g. 17:00)
        public TimeOnly DefaultEndTime { get; set; } = new TimeOnly(17, 0);

        // Default duration of a single appointment slot in minutes
        public int DefaultSlotMinutes { get; set; } = 30;

        // Location / Centro — one of 4 fixed values, never null
        [Required]
        [MaxLength(50)]
        public string Location { get; set; } = "Ponti Rossi";

        // When true, specialist is suspended and cannot accept new appointments
        public bool IsSuspended { get; set; } = false;

        public ICollection<Availability> Availabilities { get; set; } = new List<Availability>();
        public ICollection<Appointment> Appointments { get; set; } = new List<Appointment>();
    }
}
