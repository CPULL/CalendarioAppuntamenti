using CalendarioAppuntamenti.Data;
using CalendarioAppuntamenti.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CalendarioAppuntamenti.Controllers
{
    [ApiController]
    [Route("api")]
    public class AppController : ControllerBase
    {
        private readonly AppDbContext _db;

        public AppController(AppDbContext db)
        {
            _db = db;
        }

        // ──────────────────────────────────────────────
        // SPECIALISTS
        // ──────────────────────────────────────────────

        [HttpGet("specialists")]
        public async Task<IActionResult> GetSpecialists([FromQuery] string? location)
        {
            var query = _db.Specialists.AsQueryable();
            if (!string.IsNullOrEmpty(location))
                query = query.Where(s => s.Location == location);

            var specialists = await query
                .OrderBy(s => s.IsSuspended)
                .ThenBy(s => s.Name)
                .Select(s => new
                {
                    s.Id, s.Name, s.Tipo, s.Phone, s.ColorIndex,
                    s.IsSuspended, s.DefaultSlotMinutes, s.Location,
                    DefaultStartTime = s.DefaultStartTime.ToString("HH:mm"),
                    DefaultEndTime = s.DefaultEndTime.ToString("HH:mm")
                })
                .ToListAsync();

            return Ok(specialists);
        }

        [HttpGet("specialists/{id}")]
        public async Task<IActionResult> GetSpecialist(int id)
        {
            var s = await _db.Specialists.FindAsync(id);
            if (s == null) return NotFound();
            return Ok(new
            {
                s.Id, s.Name, s.Tipo, s.Phone, s.ColorIndex,
                s.IsSuspended, s.DefaultSlotMinutes, s.Location,
                DefaultStartTime = s.DefaultStartTime.ToString("HH:mm"),
                DefaultEndTime = s.DefaultEndTime.ToString("HH:mm")
            });
        }

        [HttpPost("specialists")]
        public async Task<IActionResult> CreateSpecialist([FromBody] SpecialistDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var specialist = new Specialist
            {
                Name = dto.Name, Tipo = dto.Tipo, Phone = dto.Phone,
                ColorIndex = dto.ColorIndex, IsSuspended = dto.IsSuspended,
                DefaultSlotMinutes = dto.DefaultSlotMinutes,
                Location = dto.Location,
                DefaultStartTime = TimeOnly.Parse(dto.DefaultStartTime),
                DefaultEndTime = TimeOnly.Parse(dto.DefaultEndTime)
            };
            _db.Specialists.Add(specialist);
            await _db.SaveChangesAsync();
            return Ok(new { specialist.Id });
        }

        [HttpPut("specialists/{id}")]
        public async Task<IActionResult> UpdateSpecialist(int id, [FromBody] SpecialistDto dto)
        {
            var specialist = await _db.Specialists.FindAsync(id);
            if (specialist == null) return NotFound();
            specialist.Name = dto.Name; specialist.Tipo = dto.Tipo;
            specialist.Phone = dto.Phone; specialist.ColorIndex = dto.ColorIndex;
            specialist.IsSuspended = dto.IsSuspended;
            specialist.DefaultSlotMinutes = dto.DefaultSlotMinutes;
            specialist.Location = dto.Location;
            specialist.DefaultStartTime = TimeOnly.Parse(dto.DefaultStartTime);
            specialist.DefaultEndTime = TimeOnly.Parse(dto.DefaultEndTime);
            await _db.SaveChangesAsync();
            return Ok();
        }

        [HttpDelete("specialists/{id}")]
        public async Task<IActionResult> DeleteSpecialist(int id)
        {
            var specialist = await _db.Specialists.FindAsync(id);
            if (specialist == null) return NotFound();
            _db.Specialists.Remove(specialist);
            await _db.SaveChangesAsync();
            return Ok();
        }

        // ──────────────────────────────────────────────
        // THERAPISTS
        // ──────────────────────────────────────────────

        [HttpGet("therapists")]
        public async Task<IActionResult> GetTherapists()
        {
            var therapists = await _db.Therapists
                .OrderBy(t => t.IsSuspended)
                .ThenBy(t => t.Name)
                .Select(t => new { t.Id, t.Name, t.Phone, t.IsSuspended })
                .ToListAsync();
            return Ok(therapists);
        }

        [HttpGet("therapists/{id}")]
        public async Task<IActionResult> GetTherapist(int id)
        {
            var t = await _db.Therapists.FindAsync(id);
            if (t == null) return NotFound();
            return Ok(new { t.Id, t.Name, t.Phone, t.IsSuspended });
        }

        [HttpPost("therapists")]
        public async Task<IActionResult> CreateTherapist([FromBody] TherapistDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var therapist = new Therapist { Name = dto.Name, Phone = dto.Phone, IsSuspended = dto.IsSuspended };
            _db.Therapists.Add(therapist);
            await _db.SaveChangesAsync();
            return Ok(new { therapist.Id });
        }

        [HttpPut("therapists/{id}")]
        public async Task<IActionResult> UpdateTherapist(int id, [FromBody] TherapistDto dto)
        {
            var therapist = await _db.Therapists.FindAsync(id);
            if (therapist == null) return NotFound();
            therapist.Name = dto.Name;
            therapist.Phone = dto.Phone;
            therapist.IsSuspended = dto.IsSuspended;
            await _db.SaveChangesAsync();
            return Ok();
        }

        [HttpDelete("therapists/{id}")]
        public async Task<IActionResult> DeleteTherapist(int id)
        {
            var therapist = await _db.Therapists.FindAsync(id);
            if (therapist == null) return NotFound();
            _db.Therapists.Remove(therapist);
            await _db.SaveChangesAsync();
            return Ok();
        }

        // GET api/therapists/search?q=mario
        [HttpGet("therapists/search")]
        public async Task<IActionResult> SearchTherapists([FromQuery] string q)
        {
            if (string.IsNullOrEmpty(q) || q.Length < 2)
                return Ok(new List<object>());

            var results = await _db.Therapists
                .Where(t => !t.IsSuspended && t.Name.Contains(q))
                .OrderBy(t => t.Name)
                .Take(10)
                .Select(t => new { t.Id, t.Name, t.Phone })
                .ToListAsync();

            return Ok(results);
        }

        // GET api/therapists/{id}/appointments — future appointments for therapist detail page
        [HttpGet("therapists/{id}/appointments")]
        public async Task<IActionResult> GetTherapistAppointments(int id)
        {
            var today = DateOnly.FromDateTime(DateTime.Today);
            var results = await _db.Appointments
                .Include(a => a.Specialist)
                .Where(a => (a.TherapistId == id || a.TherapistId2 == id || a.TherapistId3 == id) && a.Date >= today)
                .OrderBy(a => a.Date).ThenBy(a => a.StartTime)
                .Select(a => new
                {
                    a.Id,
                    Date = a.Date.ToString("yyyy-MM-dd"),
                    StartTime = a.StartTime.ToString("HH:mm"),
                    EndTime = a.EndTime.ToString("HH:mm"),
                    a.PatientName, a.PatientPhone,
                    SpecialistName = a.Specialist.Name,
                    SpecialistColorIndex = a.Specialist.ColorIndex
                })
                .ToListAsync();
            return Ok(results);
        }

        // ──────────────────────────────────────────────
        // AVAILABILITIES
        // ──────────────────────────────────────────────

        [HttpGet("availabilities")]
        public async Task<IActionResult> GetAvailabilities(
            [FromQuery] int? specialistId,
            [FromQuery] string? from,
            [FromQuery] string? to)
        {
            var query = _db.Availabilities.Include(a => a.Specialist).AsQueryable();

            if (specialistId.HasValue)
                query = query.Where(a => a.SpecialistId == specialistId.Value);
            if (!string.IsNullOrEmpty(from) && DateOnly.TryParse(from, out var fromDate))
                query = query.Where(a => a.Date >= fromDate);
            if (!string.IsNullOrEmpty(to) && DateOnly.TryParse(to, out var toDate))
                query = query.Where(a => a.Date <= toDate);

            var results = await query
                .OrderBy(a => a.Date).ThenBy(a => a.StartTime)
                .Select(a => new
                {
                    a.Id, a.SpecialistId,
                    SpecialistName = a.Specialist.Name,
                    SpecialistTipo = a.Specialist.Tipo,
                    SpecialistColorIndex = a.Specialist.ColorIndex,
                    SpecialistSlotMinutes = a.Specialist.DefaultSlotMinutes,
                    SpecialistLocation = a.Specialist.Location,
                    Date = a.Date.ToString("yyyy-MM-dd"),
                    StartTime = a.StartTime.ToString("HH:mm"),
                    EndTime = a.EndTime.ToString("HH:mm")
                })
                .ToListAsync();

            return Ok(results);
        }

        [HttpPost("availabilities")]
        public async Task<IActionResult> CreateAvailability([FromBody] AvailabilityDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var availability = new Availability
            {
                SpecialistId = dto.SpecialistId,
                Date = DateOnly.Parse(dto.Date),
                StartTime = TimeOnly.Parse(dto.StartTime),
                EndTime = TimeOnly.Parse(dto.EndTime)
            };
            _db.Availabilities.Add(availability);
            await _db.SaveChangesAsync();
            return Ok(new { availability.Id });
        }

        [HttpPut("availabilities/{id}")]
        public async Task<IActionResult> UpdateAvailability(int id, [FromBody] AvailabilityDto dto)
        {
            var availability = await _db.Availabilities.FindAsync(id);
            if (availability == null) return NotFound();
            availability.Date = DateOnly.Parse(dto.Date);
            availability.StartTime = TimeOnly.Parse(dto.StartTime);
            availability.EndTime = TimeOnly.Parse(dto.EndTime);
            await _db.SaveChangesAsync();
            return Ok();
        }

        [HttpDelete("availabilities/{id}")]
        public async Task<IActionResult> DeleteAvailability(int id)
        {
            var availability = await _db.Availabilities.FindAsync(id);
            if (availability == null) return NotFound();
            _db.Availabilities.Remove(availability);
            await _db.SaveChangesAsync();
            return Ok();
        }

        // ──────────────────────────────────────────────
        // APPOINTMENTS
        // ──────────────────────────────────────────────

        [HttpGet("appointments")]
        public async Task<IActionResult> GetAppointments(
            [FromQuery] string? from,
            [FromQuery] string? to,
            [FromQuery] int? specialistId)
        {
            var query = _db.Appointments
                .Include(a => a.Specialist)
                .Include(a => a.Therapist)
                .Include(a => a.Therapist2)
                .Include(a => a.Therapist3)
                .AsQueryable();

            if (specialistId.HasValue)
                query = query.Where(a => a.SpecialistId == specialistId.Value);
            if (!string.IsNullOrEmpty(from) && DateOnly.TryParse(from, out var fromDate))
                query = query.Where(a => a.Date >= fromDate);
            if (!string.IsNullOrEmpty(to) && DateOnly.TryParse(to, out var toDate))
                query = query.Where(a => a.Date <= toDate);

            var results = await query
                .OrderBy(a => a.Date).ThenBy(a => a.StartTime)
                .Select(a => new
                {
                    a.Id, a.SpecialistId,
                    SpecialistName = a.Specialist.Name,
                    SpecialistTipo = a.Specialist.Tipo,
                    SpecialistColorIndex = a.Specialist.ColorIndex,
                    SpecialistLocation = a.Specialist.Location,
                    a.AvailabilityId,
                    Date = a.Date.ToString("yyyy-MM-dd"),
                    StartTime = a.StartTime.ToString("HH:mm"),
                    EndTime = a.EndTime.ToString("HH:mm"),
                    a.PatientName, a.PatientPhone,
                    a.TherapistId,
                    TherapistName = a.Therapist != null ? a.Therapist.Name : null,
                    a.TherapistId2,
                    TherapistName2 = a.Therapist2 != null ? a.Therapist2.Name : null,
                    a.TherapistId3,
                    TherapistName3 = a.Therapist3 != null ? a.Therapist3.Name : null,
                    a.Notes
                })
                .ToListAsync();

            return Ok(results);
        }

        [HttpPost("appointments")]
        public async Task<IActionResult> CreateAppointment([FromBody] AppointmentDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);

            var startTime = TimeOnly.Parse(dto.StartTime);
            var endTime = TimeOnly.Parse(dto.EndTime);
            var date = DateOnly.Parse(dto.Date);

            var overlap = await _db.Appointments.AnyAsync(a =>
                a.SpecialistId == dto.SpecialistId && a.Date == date &&
                a.StartTime < endTime && a.EndTime > startTime);

            if (overlap) return Conflict(new { message = "Esiste già un appuntamento in questo intervallo." });

            var appointment = new Appointment
            {
                SpecialistId = dto.SpecialistId,
                AvailabilityId = dto.AvailabilityId,
                TherapistId = dto.TherapistId,
                TherapistId2 = dto.TherapistId2,
                TherapistId3 = dto.TherapistId3,
                Date = date, StartTime = startTime, EndTime = endTime,
                PatientName = dto.PatientName, PatientPhone = dto.PatientPhone,
                Notes = dto.Notes ?? string.Empty
            };

            _db.Appointments.Add(appointment);
            await _db.SaveChangesAsync();
            return Ok(new { appointment.Id });
        }

        [HttpPut("appointments/{id}")]
        public async Task<IActionResult> UpdateAppointment(int id, [FromBody] AppointmentDto dto)
        {
            var appointment = await _db.Appointments.FindAsync(id);
            if (appointment == null) return NotFound();

            var startTime = TimeOnly.Parse(dto.StartTime);
            var endTime = TimeOnly.Parse(dto.EndTime);
            var date = DateOnly.Parse(dto.Date);

            var overlap = await _db.Appointments.AnyAsync(a =>
                a.Id != id && a.SpecialistId == dto.SpecialistId && a.Date == date &&
                a.StartTime < endTime && a.EndTime > startTime);

            if (overlap) return Conflict(new { message = "Esiste già un appuntamento in questo intervallo." });

            appointment.Date = date; appointment.StartTime = startTime; appointment.EndTime = endTime;
            appointment.PatientName = dto.PatientName; appointment.PatientPhone = dto.PatientPhone;
            appointment.TherapistId = dto.TherapistId;
            appointment.TherapistId2 = dto.TherapistId2;
            appointment.TherapistId3 = dto.TherapistId3;
            appointment.Notes = dto.Notes ?? string.Empty;

            await _db.SaveChangesAsync();
            return Ok();
        }

        // PATCH api/appointments/{id}/notes — save only notes field (autosave on blur)
        [HttpPatch("appointments/{id}/notes")]
        public async Task<IActionResult> PatchNotes(int id, [FromBody] NotesDto dto)
        {
            var appointment = await _db.Appointments.FindAsync(id);
            if (appointment == null) return NotFound();
            appointment.Notes = dto.Notes ?? string.Empty;
            await _db.SaveChangesAsync();
            return Ok();
        }

        [HttpDelete("appointments/{id}")]
        public async Task<IActionResult> DeleteAppointment(int id)
        {
            var appointment = await _db.Appointments.FindAsync(id);
            if (appointment == null) return NotFound();
            _db.Appointments.Remove(appointment);
            await _db.SaveChangesAsync();
            return Ok();
        }

        [HttpGet("appointments/patients")]
        public async Task<IActionResult> GetPatientSuggestions([FromQuery] string prefix)
        {
            if (string.IsNullOrEmpty(prefix) || prefix.Length < 4)
                return Ok(new List<object>());

            var suggestions = await _db.Appointments
                .Where(a => a.PatientName.StartsWith(prefix))
                .GroupBy(a => new { a.PatientName, a.PatientPhone })
                .Select(g => new { g.Key.PatientName, g.Key.PatientPhone })
                .OrderBy(p => p.PatientName)
                .Take(10)
                .ToListAsync();

            return Ok(suggestions);
        }

        [HttpGet("appointments/search")]
        public async Task<IActionResult> SearchPatients([FromQuery] string q)
        {
            if (string.IsNullOrEmpty(q) || q.Length < 2)
                return Ok(new List<object>());

            var today = DateOnly.FromDateTime(DateTime.Today);
            var patients = await _db.Appointments
                .Where(a => a.PatientName.Contains(q) || a.PatientPhone.Contains(q))
                .GroupBy(a => new { a.PatientName, a.PatientPhone })
                .Select(g => new
                {
                    g.Key.PatientName, g.Key.PatientPhone,
                    FutureCount = g.Count(a => a.Date >= today)
                })
                .OrderBy(p => p.PatientName)
                .ToListAsync();

            return Ok(patients);
        }

        [HttpGet("appointments/bypatient")]
        public async Task<IActionResult> GetAppointmentsByPatient(
            [FromQuery] string name, [FromQuery] string? phone)
        {
            var query = _db.Appointments.Include(a => a.Specialist)
                .Where(a => a.PatientName == name);

            if (!string.IsNullOrEmpty(phone))
                query = query.Where(a => a.PatientPhone == phone);

            var today = DateOnly.FromDateTime(DateTime.Today);
            var results = await query
                .OrderBy(a => a.Date).ThenBy(a => a.StartTime)
                .Select(a => new
                {
                    a.Id, a.SpecialistId,
                    SpecialistName = a.Specialist.Name,
                    SpecialistTipo = a.Specialist.Tipo,
                    SpecialistColorIndex = a.Specialist.ColorIndex,
                    a.AvailabilityId,
                    Date = a.Date.ToString("yyyy-MM-dd"),
                    StartTime = a.StartTime.ToString("HH:mm"),
                    EndTime = a.EndTime.ToString("HH:mm"),
                    a.PatientName, a.PatientPhone,
                    IsPast = a.Date < today
                })
                .ToListAsync();

            return Ok(results);
        }

        // GET api/appointments/dayinfo — availability window + booked appointments for overlap warnings
        [HttpGet("appointments/dayinfo")]
        public async Task<IActionResult> GetDayInfo(
            [FromQuery] int specialistId, [FromQuery] int availabilityId,
            [FromQuery] string date, [FromQuery] int? excludeAppointmentId)
        {
            var availability = await _db.Availabilities.FindAsync(availabilityId);
            if (availability == null) return NotFound();

            var parsedDate = DateOnly.Parse(date);

            var booked = await _db.Appointments
                .Where(a => a.SpecialistId == specialistId && a.Date == parsedDate &&
                            (excludeAppointmentId == null || a.Id != excludeAppointmentId))
                .Select(a => new {
                    StartTime = a.StartTime.ToString("HH:mm"),
                    EndTime = a.EndTime.ToString("HH:mm")
                })
                .ToListAsync();

            return Ok(new {
                AvailabilityStart = availability.StartTime.ToString("HH:mm"),
                AvailabilityEnd = availability.EndTime.ToString("HH:mm"),
                Booked = booked
            });
        }
    }

    // ──────────────────────────────────────────────
    // DTOs
    // ──────────────────────────────────────────────

    public class SpecialistDto
    {
        public string Name { get; set; } = string.Empty;
        public string Tipo { get; set; } = string.Empty;
        public string Phone { get; set; } = string.Empty;
        public int ColorIndex { get; set; }
        public bool IsSuspended { get; set; }
        public int DefaultSlotMinutes { get; set; } = 30;
        public string Location { get; set; } = "Ponti Rossi";
        public string DefaultStartTime { get; set; } = "09:00";
        public string DefaultEndTime { get; set; } = "17:00";
    }

    public class TherapistDto
    {
        public string Name { get; set; } = string.Empty;
        public string Phone { get; set; } = string.Empty;
        public bool IsSuspended { get; set; }
    }

    public class AvailabilityDto
    {
        public int SpecialistId { get; set; }
        public string Date { get; set; } = string.Empty;
        public string StartTime { get; set; } = string.Empty;
        public string EndTime { get; set; } = string.Empty;
    }

    public class AppointmentDto
    {
        public int SpecialistId { get; set; }
        public int AvailabilityId { get; set; }
        public int? TherapistId { get; set; }
        public int? TherapistId2 { get; set; }
        public int? TherapistId3 { get; set; }
        public string Date { get; set; } = string.Empty;
        public string StartTime { get; set; } = string.Empty;
        public string EndTime { get; set; } = string.Empty;
        public string PatientName { get; set; } = string.Empty;
        public string PatientPhone { get; set; } = string.Empty;
        public string? Notes { get; set; }
    }

    public class NotesDto
    {
        public string? Notes { get; set; }
    }
}
