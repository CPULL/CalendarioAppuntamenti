using System.ComponentModel.DataAnnotations;

namespace CalendarioAppuntamenti.Models
{
    public class Availability
    {
        public int Id { get; set; }

        public int SpecialistId { get; set; }
        public Specialist Specialist { get; set; } = null!;

        // The specific date this availability applies to
        [Required]
        public DateOnly Date { get; set; }

        // Start and end time of the availability slot
        [Required]
        public TimeOnly StartTime { get; set; }

        [Required]
        public TimeOnly EndTime { get; set; }

        public ICollection<Appointment> Appointments { get; set; } = new List<Appointment>();
    }
}
