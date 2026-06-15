using CalendarioAppuntamenti.Models;
using Microsoft.EntityFrameworkCore;

namespace CalendarioAppuntamenti.Data
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

        public DbSet<Specialist> Specialists { get; set; }
        public DbSet<Availability> Availabilities { get; set; }
        public DbSet<Appointment> Appointments { get; set; }
        public DbSet<Therapist> Therapists { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<Specialist>(entity =>
            {
                entity.HasKey(s => s.Id);
                entity.Property(s => s.Name).IsRequired().HasMaxLength(100);
                entity.Property(s => s.Tipo).HasMaxLength(50);
                entity.Property(s => s.Phone).HasMaxLength(20);
                entity.Property(s => s.ColorIndex).HasDefaultValue(0);
                entity.Property(s => s.DefaultSlotMinutes).HasDefaultValue(30);
                entity.Property(s => s.Location).IsRequired().HasMaxLength(50).HasDefaultValue("Ponti Rossi");
                entity.Property(s => s.IsSuspended).HasDefaultValue(false);
                entity.Property(s => s.DefaultStartTime).HasColumnType("time");
                entity.Property(s => s.DefaultEndTime).HasColumnType("time");
            });

            modelBuilder.Entity<Availability>(entity =>
            {
                entity.HasKey(a => a.Id);
                entity.Property(a => a.Date).HasColumnType("date");
                entity.Property(a => a.StartTime).HasColumnType("time");
                entity.Property(a => a.EndTime).HasColumnType("time");
                entity.HasOne(a => a.Specialist)
                    .WithMany(s => s.Availabilities)
                    .HasForeignKey(a => a.SpecialistId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            modelBuilder.Entity<Therapist>(entity =>
            {
                entity.HasKey(t => t.Id);
                entity.Property(t => t.Name).IsRequired().HasMaxLength(100);
                entity.Property(t => t.Phone).HasMaxLength(20);
                entity.Property(t => t.IsSuspended).HasDefaultValue(false);
            });

            modelBuilder.Entity<Appointment>(entity =>
            {
                entity.HasKey(a => a.Id);
                entity.Property(a => a.Date).HasColumnType("date");
                entity.Property(a => a.StartTime).HasColumnType("time");
                entity.Property(a => a.EndTime).HasColumnType("time");
                entity.Property(a => a.PatientName).IsRequired().HasMaxLength(100);
                entity.Property(a => a.PatientPhone).HasMaxLength(20);
                entity.Property(a => a.Notes).HasMaxLength(2000).HasDefaultValue("");

                entity.HasOne(a => a.Specialist)
                    .WithMany(s => s.Appointments)
                    .HasForeignKey(a => a.SpecialistId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(a => a.Availability)
                    .WithMany(av => av.Appointments)
                    .HasForeignKey(a => a.AvailabilityId)
                    .OnDelete(DeleteBehavior.Restrict);

                // Three independent nullable therapist FKs — no cascade to avoid
                // multiple cascade path issues
                entity.HasOne(a => a.Therapist)
                    .WithMany()
                    .HasForeignKey(a => a.TherapistId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(a => a.Therapist2)
                    .WithMany()
                    .HasForeignKey(a => a.TherapistId2)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(a => a.Therapist3)
                    .WithMany()
                    .HasForeignKey(a => a.TherapistId3)
                    .OnDelete(DeleteBehavior.SetNull);
            });
        }
    }
}
