package cl.smartvolt.backend.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "solicitudes")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Solicitud {
    @Id
    private String solicitudId;
    private String workerId;
    private String siteId;
    private String fecha;
    private Double horas;
    private String motivo;
    private String estado; // PENDIENTE / APROBADA / RECHAZADA
    private String notaCapataz;
}
