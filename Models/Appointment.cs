using System.ComponentModel.DataAnnotations;

namespace CalendarioAppuntamenti.Models
{
    public class Appointment
    {
        public int Id { get; set; }

        public int SpecialistId { get; set; }
        public Specialist Specialist { get; set; } = null!;

        public int AvailabilityId { get; set; }
        public Availability Availability { get; set; } = null!;

        // Up to 3 optional therapists
        public int? TherapistId { get; set; }
        public Therapist? Therapist { get; set; }

        public int? TherapistId2 { get; set; }
        public Therapist? Therapist2 { get; set; }

        public int? TherapistId3 { get; set; }
        public Therapist? Therapist3 { get; set; }

        [Required]
        public DateOnly Date { get; set; }

        [Required]
        public TimeOnly StartTime { get; set; }

        [Required]
        public TimeOnly EndTime { get; set; }

        [Required]
        [MaxLength(100)]
        public string PatientName { get; set; } = string.Empty;

        [MaxLength(20)]
        public string PatientPhone { get; set; } = string.Empty;

        [MaxLength(2000)]
        public string Notes { get; set; } = string.Empty;
    }
}
