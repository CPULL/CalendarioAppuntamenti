using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CalendarioAppuntamenti.Migrations
{
    /// <inheritdoc />
    public partial class Therapist2and3 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "TherapistId1",
                table: "Appointments",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "TherapistId2",
                table: "Appointments",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "TherapistId3",
                table: "Appointments",
                type: "int",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Appointments_TherapistId1",
                table: "Appointments",
                column: "TherapistId1");

            migrationBuilder.CreateIndex(
                name: "IX_Appointments_TherapistId2",
                table: "Appointments",
                column: "TherapistId2");

            migrationBuilder.CreateIndex(
                name: "IX_Appointments_TherapistId3",
                table: "Appointments",
                column: "TherapistId3");

            migrationBuilder.AddForeignKey(
                name: "FK_Appointments_Therapists_TherapistId1",
                table: "Appointments",
                column: "TherapistId1",
                principalTable: "Therapists",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_Appointments_Therapists_TherapistId2",
                table: "Appointments",
                column: "TherapistId2",
                principalTable: "Therapists",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_Appointments_Therapists_TherapistId3",
                table: "Appointments",
                column: "TherapistId3",
                principalTable: "Therapists",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Appointments_Therapists_TherapistId1",
                table: "Appointments");

            migrationBuilder.DropForeignKey(
                name: "FK_Appointments_Therapists_TherapistId2",
                table: "Appointments");

            migrationBuilder.DropForeignKey(
                name: "FK_Appointments_Therapists_TherapistId3",
                table: "Appointments");

            migrationBuilder.DropIndex(
                name: "IX_Appointments_TherapistId1",
                table: "Appointments");

            migrationBuilder.DropIndex(
                name: "IX_Appointments_TherapistId2",
                table: "Appointments");

            migrationBuilder.DropIndex(
                name: "IX_Appointments_TherapistId3",
                table: "Appointments");

            migrationBuilder.DropColumn(
                name: "TherapistId1",
                table: "Appointments");

            migrationBuilder.DropColumn(
                name: "TherapistId2",
                table: "Appointments");

            migrationBuilder.DropColumn(
                name: "TherapistId3",
                table: "Appointments");
        }
    }
}
